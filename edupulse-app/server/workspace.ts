import {validateSyllabusRemoval} from '../src/utils/syllabusLifecycle.js'
import {outlineSectionSchema} from '../src/utils/outlineSectionSchema.js'
import { z } from 'zod'
import { createHash } from 'node:crypto'
import { ApiError, type Identity } from './contracts.js'
import { APPROVED_FILE_LIMIT } from '../src/lib/syllabusLimits.js'
import { config } from './config.js'
import { localDb, userDb } from './database.js'
import { supportAction } from './domains/support.js'

export const WORKSPACE_BYTES = 3_000_000
const outlineRow = z.looseObject({ week: z.number().int().min(1).max(52), ilos: z.string().max(5000).default(''), contents: z.array(z.string().max(2000)).max(40).default([]), sections:z.array(outlineSectionSchema).min(1).max(12).optional() })
const approvedFile = z.object({ name: z.string().min(1).max(255), size: z.number().int().positive().max(APPROVED_FILE_LIMIT), base64: z.string().min(1).max(Math.ceil(APPROVED_FILE_LIMIT / 3) * 4).regex(/^[A-Za-z0-9+/]*={0,2}$/), sha256: z.string().regex(/^[a-f0-9]{64}$/), uploadedAt: z.string().datetime(), approvalAttested: z.literal(true) })
const localSyllabusReference = z.object({ name: z.string().min(1).max(255), sha256: z.string().regex(/^[a-f0-9]{64}$/), academicYear: z.string().regex(/^\d{4}-\d{4}$/) })
const syllabus = z.looseObject({ id: z.string().min(1).max(120), courseCode: z.string().min(1).max(80), courseTitle: z.string().min(1).max(240), status: z.enum(['drafted', 'checked', 'downloaded_for_approval', 'approved_uploaded', 'active', 'archived']), courseOutline: z.array(outlineRow).max(52).default([]), extractedCourseOutline: z.array(outlineRow).max(52).optional(), sample: z.boolean().optional(), suspended:z.boolean().optional(), suspendedStatus:z.enum(['drafted','checked','downloaded_for_approval','approved_uploaded','active','archived']).optional(), approvedFile: approvedFile.optional(), localSyllabusReference: localSyllabusReference.optional() }).superRefine((value, ctx) => {
  if(value.suspended&&value.status!=='archived')ctx.addIssue({code:'custom',message:'A suspended syllabus must remain inactive.'})
  if (new Set(value.courseOutline.map(row => row.week)).size !== value.courseOutline.length) ctx.addIssue({ code: 'custom', message: 'Outline weeks must be unique.' })
  if (!value.sample && ['active', 'approved_uploaded'].includes(value.status) && (!value.approvedFile || !value.courseOutline.some(row => row.ilos.trim() && row.contents.some(text => text.trim())))) ctx.addIssue({ code: 'custom', message: 'An approved file and extracted outline are required.' })
})
const contentItem = z.looseObject({ syllabusId: z.string().max(120), week: z.number().int().min(1).max(52), type: z.enum(['material', 'activity', 'assessment']), status: z.enum(['draft', 'checked', 'published', 'hidden']), releaseAt:z.string().datetime().optional(),dueAt:z.string().datetime().optional(), content: z.looseObject({ title: z.string().max(240),assessmentPolicy:z.object({maxAttempts:z.number().int().min(1).max(3),durationSeconds:z.number().int().min(0).max(7200)}).optional() }) }).superRefine((item,ctx)=>{
  if(item.releaseAt&&item.dueAt&&item.dueAt<=item.releaseAt)ctx.addIssue({code:'custom',message:'The deadline must follow the release time.'})
  if('generationCheckpoint' in item&&item.status!=='draft')ctx.addIssue({code:'custom',message:'Unfinished generation must remain a draft. Resume it before checking or publishing.'})
})
const intakeRow = z.record(z.string().max(80), z.string().max(500))
const intake = z.object({ courses: z.array(intakeRow).max(1000), loads: z.array(intakeRow).max(1000), rosters: z.array(intakeRow).max(1000), history: z.array(z.object({ id: z.string().max(80), filename: z.string().max(255), kind: z.enum(['courses', 'loads', 'rosters']), importedAt: z.string().datetime(), created: z.number().int().nonnegative(), updated: z.number().int().nonnegative(), rejected: z.number().int().nonnegative() })).max(50) })
const registrations = z.array(z.record(z.string(), z.unknown())).max(200), acknowledgments = z.array(z.string().max(500)).max(200)
const enrollmentOverrides = z.array(z.object({ courseCode: z.string().min(1).max(80), studentEmail: z.email().max(254).toLowerCase(), excluded: z.boolean(), suspended:z.boolean().optional(),displayName:z.string().trim().min(1).max(200).optional(),studentRef:z.string().trim().max(80).optional(),yearLevel:z.number().int().min(1).max(4).optional(), blockSection: z.string().trim().min(1).max(80).optional() })).max(5000)
/** Rules that span several entries. A partial save applies them to the parts it carries. */
const consistent = (value: { content: object; syllabi: z.infer<typeof syllabus>[]; enrollmentOverrides?: z.infer<typeof enrollmentOverrides> }, ctx: z.RefinementCtx) => {
  if (Object.keys(value.content).length > 1000) ctx.addIssue({ code: 'custom', message: 'Workspace is limited to 1,000 courseware items.' })
  for(const [syllabusIndex,syllabus] of value.syllabi.entries()){
   const shared=new Map<string,string>()
   for(const [weekIndex,row] of syllabus.courseOutline.entries()){
    if(new Set(row.sections?.map(section=>section.id)).size!==(row.sections?.length||0))ctx.addIssue({code:'custom',path:['syllabi',syllabusIndex,'courseOutline',weekIndex,'sections'],message:'Section IDs must be unique within a week.'})
    for(const [sectionIndex,section] of (row.sections||[]).entries()){const serialized=JSON.stringify(section);if(shared.has(section.id)&&shared.get(section.id)!==serialized)ctx.addIssue({code:'custom',path:['syllabi',syllabusIndex,'courseOutline',weekIndex,'sections',sectionIndex],message:'A shared section must have the same content in every covered week.'});shared.set(section.id,serialized)}
   }
  }
  if (new Set(value.syllabi.map(s => s.id)).size !== value.syllabi.length) ctx.addIssue({ code: 'custom', message: 'Syllabus IDs must be unique.' })
  if (new Set((value.enrollmentOverrides || []).map(item => `${item.courseCode}:${item.studentEmail}`)).size !== (value.enrollmentOverrides || []).length) ctx.addIssue({ code: 'custom', message: 'Student course-membership overrides must be unique.' })
}
export const workspaceData = z.object({ syllabi: z.array(syllabus).max(50), content: z.record(z.string().max(200), contentItem), registrations: registrations.default([]), intake: intake.optional(), acknowledgments: acknowledgments.optional(), enrollmentOverrides: enrollmentOverrides.optional() }).superRefine(consistent)
// Lists are named without defaults: a list that is absent from a partial save must stay as it is.
export const workspacePatchInput = z.strictObject({ revision: z.number().int().positive(), patch: z.strictObject({
  set: z.strictObject({ syllabi: z.array(syllabus).max(50).optional(), registrations: registrations.optional(), intake: intake.optional(), acknowledgments: acknowledgments.optional(), enrollmentOverrides: enrollmentOverrides.optional() }),
  items: z.record(z.string().max(200), contentItem), remove: z.array(z.string().max(200)).max(1000),
}).superRefine((patch, ctx) => consistent({ content: patch.items, syllabi: patch.set.syllabi || [], enrollmentOverrides: patch.set.enrollmentOverrides }, ctx)) })
export const workspaceInput = z.object({ revision: z.number().int().nonnegative(), data: workspaceData })
export type WorkspaceData = z.infer<typeof workspaceData>
export type WorkspaceSnapshot = { revision: number; data: WorkspaceData | null; updated_at: string | null; mode: 'local' | 'cloud' | 'preview'; unchanged?: true; partialSave?: true }
type Row = Omit<WorkspaceSnapshot, 'mode'>
const mode = () => config().database === 'local' ? 'local' as const : 'cloud' as const

const summaryOutput = z.object({
  revision: z.number().int().nonnegative(),
  syllabusCount: z.number().int().nonnegative(),
  itemCount: z.number().int().nonnegative(),
  syllabi: z.array(z.object({
    courseCode: z.string(), courseTitle: z.string(), status: z.string(), weeks: z.number().int().nonnegative()
  })).max(12),
})

export async function readWorkspaceSummary(identity: Identity, signal?: AbortSignal) {
  signal?.throwIfAborted()
  const { data, error } = identity.supportActor
    ? { data: await supportAction(identity, 'workspace.summary', {}, signal), error: null }
    : await userDb(identity, signal).rpc('edupulse_workspace_summary')
  signal?.throwIfAborted()
  const summary = summaryOutput.safeParse(data)
  if (error || !summary.success) throw new ApiError(503, 'WORKSPACE_UNAVAILABLE', 'Your saved workspace summary could not be loaded.')
  return summary.data
}

export async function readWorkspace(identity: Identity, known?: number, signal?: AbortSignal): Promise<WorkspaceSnapshot> {
  signal?.throwIfAborted()
  if (identity.role === 'guest') return { revision: 0, data: null, updated_at: null, mode: 'preview' }
  // A background check names the revision it already holds. Only the revision column is read then,
  // so an unchanged workspace costs neither the document's transfer nor reading it from disk.
  // The selected-account gateway checks the revision and returns the appropriate fields in its one call below.
  if (known !== undefined && !identity.supportActor) {
    let head: { revision: number | string; updated_at: string | null } | undefined
    if (config().database === 'local') head = (await (await localDb()).query<Row>('SELECT revision, updated_at FROM ep_workspaces WHERE owner_id=$1', [identity.id])).rows[0]
    else {
      const { data, error } = await userDb(identity, signal).from('edupulse_workspaces').select('revision,updated_at').maybeSingle()
      if (error) throw new ApiError(503, 'WORKSPACE_UNAVAILABLE', 'Your saved workspace could not be loaded. Local edits have been preserved.')
      head = data || undefined
    }
    signal?.throwIfAborted()
    if (Number(head?.revision || 0) === known) return { revision: known, data: null, updated_at: head?.updated_at || null, mode: mode(), unchanged: true, partialSave: true }
  }
  let row: Row | undefined
  if (config().database === 'local') {
    row = (await (await localDb()).query<Row>('SELECT revision, data, updated_at FROM ep_workspaces WHERE owner_id=$1', [identity.id])).rows[0]
  } else {
    const { data, error } = identity.supportActor ? { data: await supportAction(identity, 'workspace.read', known === undefined ? {} : { known }, signal), error: null } : await userDb(identity, signal).from('edupulse_workspaces').select('revision,data,updated_at').maybeSingle()
    if (error) throw new ApiError(503, 'WORKSPACE_UNAVAILABLE', 'Your saved workspace could not be loaded. Local edits have been preserved.')
    row = data || undefined
  }
  signal?.throwIfAborted()
  if (row?.unchanged && known !== undefined && Number(row.revision) === known) {
    return { revision: known, data: null, updated_at: row.updated_at, mode: mode(), unchanged: true, partialSave: true }
  }
  const parsed = row ? workspaceData.safeParse(row.data) : null
  if (parsed && !parsed.success) throw new ApiError(503, 'WORKSPACE_INVALID', 'The saved workspace needs repair. Your pending local edits are preserved; export a backup before continuing.')
  return { revision: Number(row?.revision || 0), data: parsed?.success ? parsed.data : null, updated_at: row?.updated_at || null, mode: mode(), partialSave: true }
}

function checkSyllabi(identity: Identity, syllabi: WorkspaceData['syllabi']) {
  if (!identity.local && syllabi.some(s => s.sample)) throw new ApiError(400, 'SAMPLE_WORKSPACE', 'Copy sample syllabi as drafts before saving them to an account workspace.')
  for (const syllabus of syllabi) {
    const file = syllabus.approvedFile
    if (!file) continue
    const bytes = Buffer.from(file.base64, 'base64')
    const formatMatches = /\.pdf$/i.test(file.name) ? bytes.subarray(0, 5).toString('ascii') === '%PDF-'
      : /\.docx$/i.test(file.name) && bytes[0] === 80 && bytes[1] === 75 && bytes[2] === 3 && bytes[3] === 4
    if (bytes.length !== file.size || !formatMatches || createHash('sha256').update(bytes).digest('hex') !== file.sha256) throw new ApiError(400, 'INVALID_ATTACHMENT', 'An approved attachment failed its file type, size or checksum check. Upload the original DOCX or PDF again.')
  }
}
const workspaceLimit = () => new ApiError(413, 'WORKSPACE_LIMIT', 'This workspace exceeds 3 MB. Export a backup and remove unused attachments before retrying.')
const conflict = () => new ApiError(409, 'WORKSPACE_CONFLICT', 'A newer workspace exists. Export your pending edits, then load the latest server copy.')
function saveError(error: { code?: string; message: string }) {
  if (error.code === '40001') return conflict()
  if (error.code === '54000') return workspaceLimit()
  if (error.code === '22023' && error.message === 'A course block supports up to 35 students') return new ApiError(400, 'ROSTER_LIMIT', 'A course block supports up to 35 students. Select another block for the remaining students.')
  if (error.code === '22023') return new ApiError(400, 'WORKSPACE_INVALID', error.message)
  return new ApiError(503, 'WORKSPACE_UNAVAILABLE', 'Cloud save failed. Your edits remain on this device; retry when connected.')
}

/** Autosave: only the changed parts travel, and only the new revision comes back. `recordsChanged` is false when no class record could change. */
export async function patchWorkspace(identity: Identity, input: z.infer<typeof workspacePatchInput>) {
  if (!['instructor', 'admin', 'dean', 'associate_dean'].includes(identity.role)) throw new ApiError(403, 'FORBIDDEN', 'An academic account is required to save an academic workspace.')
  const { revision, patch } = input
  checkSyllabi(identity, patch.set.syllabi || [])
  if (config().database === 'local') {
    const saved = await readWorkspace(identity)
    if (!saved.data || saved.revision !== revision) throw conflict()
    const content = Object.fromEntries(Object.entries({ ...saved.data.content, ...patch.items }).filter(([key]) => !patch.remove.includes(key)))
    const { data: _data, ...result } = await saveWorkspace(identity, { revision, data: { ...saved.data, ...patch.set, content } })
    return result
  }
  const { data, error } = identity.supportActor ? { data: await supportAction(identity, 'workspace.patch', input), error: null }
    : await userDb(identity).rpc('edupulse_patch_workspace', { expected_revision: revision, patch })
  if (error) throw saveError(error)
  const row = data?.[0]
  if (!row) throw conflict()
  return { revision: Number(row.revision), updated_at: row.updated_at as string, mode: mode(), recordsChanged: row.records_changed !== false }
}

export async function saveWorkspace(identity: Identity, input: z.infer<typeof workspaceInput>): Promise<WorkspaceSnapshot> {
  if (!['instructor', 'admin', 'dean', 'associate_dean'].includes(identity.role)) throw new ApiError(403, 'FORBIDDEN', 'An academic account is required to save an academic workspace.')
  const validated=workspaceInput.safeParse(input)
  if(!validated.success)throw new ApiError(400,'WORKSPACE_INVALID',validated.error.issues.slice(0,5).map(issue=>`${issue.path.join('.')}: ${issue.message}`).join('; '))
  input=validated.data
  checkSyllabi(identity, input.data.syllabi)
  const body = JSON.stringify(input.data)
  if (Buffer.byteLength(body) > WORKSPACE_BYTES) throw workspaceLimit()
  let row: Row | undefined
  if (config().database === 'local') {
    const pg = await localDb()
    const previous=(await pg.query<{data:WorkspaceData;revision:number}>('SELECT data,revision FROM ep_workspaces WHERE owner_id=$1',[identity.id])).rows[0]
    if(previous&&previous.revision===input.revision)try{validateSyllabusRemoval(previous.data,input.data)}catch(error){throw new ApiError(400,'SYLLABUS_SUSPENSION_REQUIRED',(error as Error).message)}
    row = (await pg.query<Row>(`INSERT INTO ep_workspaces(owner_id,revision,data) SELECT $1,1,$2::jsonb WHERE $3::int=0
      ON CONFLICT(owner_id) DO NOTHING RETURNING revision,data,updated_at`, [identity.id, body, input.revision])).rows[0]
    if (!row && input.revision > 0) row = (await pg.query<Row>(`UPDATE ep_workspaces SET data=$2::jsonb, revision=revision+1, updated_at=now() WHERE owner_id=$1 AND revision=$3 RETURNING revision,data,updated_at`, [identity.id, body, input.revision])).rows[0]
  } else {
    const { data, error } = identity.supportActor ? { data: await supportAction(identity, 'workspace.save', input), error: null } : await userDb(identity).rpc('edupulse_save_workspace', { expected_revision: input.revision, snapshot: input.data })
    if (error) throw saveError(error)
    row = data?.[0]
  }
  if (!row) throw conflict()
  return { ...row, revision: Number(row.revision), mode: mode() }
}

export async function openLocalSyllabus(identity: Identity, syllabus: string, checksum: string) {
  if (identity.local || !['instructor', 'admin'].includes(identity.role)) throw new ApiError(403, 'FORBIDDEN', 'Open this file from its instructor account.')
  if (!syllabus || syllabus.length > 120 || !/^[a-f0-9]{64}$/.test(checksum)) throw new ApiError(400, 'INVALID_FILE', 'This syllabus file reference is invalid.')
  const input = { syllabus, checksum }
  const { data, error } = identity.supportActor
    ? { data: await supportAction(identity, 'workspace.original_syllabus', input), error: null }
    : await userDb(identity).rpc('edupulse_open_local_syllabus', input)
  if (error) throw new ApiError(503, 'FILE_UNAVAILABLE', 'The original syllabus could not be loaded. Try again.')
  if (!data) throw new ApiError(404, 'FILE_UNAVAILABLE', 'This original syllabus is unavailable for your current class access.')
  return data
}
