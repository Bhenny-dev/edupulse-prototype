import type { ChatInput, CourseInput } from '../../server/contracts'
import type { AgentAnswer } from './rag/agents'
import { needsSystemAnswer, explicitWebRequest } from './systemChatPolicy'

let accessToken: string | undefined
let sessionVersion = 0
let supportSubject: string | undefined
export function setAiSubject(id?: string) { if (id !== supportSubject) sessionVersion++; supportSubject = id }
export function setAiAccessToken(token?: string) { if (token !== accessToken) sessionVersion++; accessToken = token }
export const aiSessionVersion = () => sessionVersion
export class ApiRequestError extends Error {
  constructor(message: string, public status: number, public code?: string, public retryAfterSeconds?: number) { super(message) }
}

type AcademicCommandIntent = { operation?: string; action?: string }
const academicReadOperations = new Set(['read-publication', 'instructor-assessment-key', 'feedback', 'student-records'])
export function isReadOnlyAcademicCommand(command: AcademicCommandIntent | null | undefined) {
  return academicReadOperations.has(command?.operation || '') || (command?.operation === 'class-join' && command.action === 'lookup')
}

type RequestOptions = { timeoutMs?: number; keepalive?: boolean; raw?: Blob; headers?: Record<string, string>; query?: Record<string, string> }
// Generation is bounded by the server's own budget (110 s hosted, up to 10 minutes in the local app),
// so the browser waits for the server's answer or its timeout error instead of giving up first.
const LONG_ACTIONS = new Set(['chat', 'courseware', 'references', 'operator', 'provider-test'])
export async function aiRequest<T>(action: string, method = 'GET', body?: unknown, signal?: AbortSignal, options: RequestOptions = {}): Promise<T> {
  const requestToken = accessToken, version = sessionVersion
  const abort = AbortSignal.any([AbortSignal.timeout(options.timeoutMs ?? (LONG_ACTIONS.has(action) ? 610000 : 125000)), ...(signal ? [signal] : [])])
  const transportError = (error: unknown): never => {
    if (signal?.aborted) throw error
    if (abort.aborted) throw new ApiRequestError('The server did not confirm this request before it timed out. Retry when the connection is available.', 504, 'TIMEOUT')
    throw new ApiRequestError('The connection was interrupted before the server confirmed the request. Check your connection and retry.', 0, 'NETWORK_ERROR')
  }
  const response = await fetch(`/api/ai?${new URLSearchParams({ ...options.query, action })}`, {
    method, keepalive: options.keepalive,
    headers: { ...(body ? { 'Content-Type': 'application/json' } : options.raw ? { 'Content-Type': 'application/octet-stream' } : {}), ...(requestToken ? { Authorization: `Bearer ${requestToken}` } : {}), ...(supportSubject ? { 'X-EduPulse-Subject': supportSubject } : {}), ...options.headers },
    ...(body ? { body: JSON.stringify(body) } : options.raw ? { body: options.raw } : {}), signal: abort,
  }).catch(transportError)
  if (!response.headers.get('content-type')?.includes('application/json')) throw new ApiRequestError(response.status === 504 ? 'The server stopped this request before it finished. Check the saved state before retrying.' : 'The AI API did not return a usable response. Check the deployment and retry.', response.status || 502, response.status === 504 ? 'TIMEOUT' : 'INVALID_RESPONSE')
  const data = await response.json().catch(error => { if (error instanceof SyntaxError) throw new ApiRequestError('The AI API returned an unreadable response. Check the deployment and retry.', 502, 'INVALID_RESPONSE'); return transportError(error) })
  if (typeof window !== 'undefined' && requestToken === accessToken && ['chat', 'courseware', 'operator'].includes(action) && ((!data.pending && response.ok) || ['MODEL_NOT_AVAILABLE', 'MODEL_INCOMPATIBLE', 'PROVIDER_AUTH', 'PROVIDER_CREDITS', 'PROVIDER_KEY_LIMIT', 'PROVIDER_QUOTA', 'PROVIDER_DAILY_LIMIT', 'PROVIDER_PLAN_REQUIRED', 'PROVIDER_WORKSPACE_REQUIRED', 'KEY_UNREADABLE', 'EMPTY_RESPONSE'].includes(data.error?.code))) window.dispatchEvent(new Event('edupulse-ai-change'))
  if (version !== sessionVersion) throw new ApiRequestError('The account view changed. The previous response was discarded.', 409, 'SESSION_CHANGED')
  if (!response.ok) throw new ApiRequestError(data.error?.message || `Request failed (${response.status}).`, response.status, data.error?.code, Number(data.error?.retryAfterSeconds) || undefined)
  const command = body as AcademicCommandIntent | null | undefined
  // A save that touched only drafts leaves every class record as it was, so nothing is read again.
  const workspaceWrite = action === 'workspace' && method === 'PUT' && data.recordsChanged !== false
  const academicWrite = action === 'academic' && method === 'POST' && !isReadOnlyAcademicCommand(command)
  if (typeof window !== 'undefined' && requestToken === accessToken && (workspaceWrite || academicWrite)) {
    window.dispatchEvent(new CustomEvent('edupulse-records-change', { detail: { action, operation: command?.operation } }))
  }
  if (typeof window !== 'undefined' && requestToken === accessToken && ['chat', 'courseware'].includes(action) && Array.isArray(data.agentReport)) {
    // Agent reports contain only names, outcomes and timing. Never forward prompts,
    // answers, source excerpts or credentials to the settings dashboard.
    window.dispatchEvent(new CustomEvent('edupulse-agent-report', { detail: { id: data.requestId, agents: data.agentReport, checkedAt: new Date().toISOString() } }))
  }
  return data as T
}

export type AiHealth = {
  version: string; provider: string; model: string | null; ready: boolean; message: string
  database: { ready: boolean; kind: string; message: string }; identity: { mode: string; role: string }; checkedAt: string
  connection?: { provider: string; model: string; source: string; expiresAt: string | null; testedAt?: string; workspaceId?: string; catalogCount?: number; catalogSyncedAt?: string } | null
  pipeline?: { retrieval: string; extraction: { formats: string[]; maxBytes: number; sandbox: string }; agents: string[]; recentAgentRun?: { id: string; workflow: 'chat' | 'courseware'; outcome: string; agents: { agent: string; operation: 'invoke_agent'; steps: number; ms: number; status: 'done' | 'skipped' | 'fallback' | 'revised' | 'declined'; goalMet: boolean }[]; checkedAt: string } | null }
}
export type AiAnswer = AgentAnswer
export const getAiHealth = (signal?: AbortSignal) => aiRequest<AiHealth>('health', 'GET', undefined, signal)

export type ExtractionReport = {
  fileName: string; kind: string; mime: string; bytes: number; text: string; truncated: boolean; meta: Record<string, unknown>
  quality: { score: number; grade: string; warnings: string[]; metrics: Record<string, number>; injection: { flagged: boolean; samples: string[] } }
  sandbox: { mode: string; heapLimitMb: number; timeoutMs: number; environment: string; ms: number }
  stages: { name: string; ms: number; detail: string }[]
}
export const UPLOAD_ACCEPT = '.pdf,.docx,.pptx,.xlsx,.html,.htm,.txt,.md,.markdown,.csv'
/** Source uploads must contain searchable text; image files cannot use local OCR. */
/** The chat also takes the registrar's class list (.xls), read with a deterministic workbook parser. */
export const CHAT_UPLOAD_ACCEPT = `${UPLOAD_ACCEPT},.xls`
export const isImageFile = (file: Pick<File, 'name' | 'type'>) => /^image\/(?:png|jpe?g|webp|gif|bmp)$/i.test(file.type) || /\.(?:png|jpe?g|webp|gif|bmp)$/i.test(file.name)
/** Uploads raw bytes for sandboxed extraction. Nothing is stored until the text is indexed. */
export async function extractDocument(file: File, signal?: AbortSignal) {
  if (file.size > 4_000_000) throw new Error('Files must be 4 MB or smaller.')
  if (!file.size) throw new Error('The file is empty.')
  return aiRequest<ExtractionReport>('extract', 'POST', undefined, signal, { raw: file, headers: { 'X-File-Name': encodeURIComponent(file.name.slice(-255)) } })
}

/** Knowledge-library source type for an extraction (a workbook is indexed as its comma-separated rows). */
export const sourceTypeFor = (kind: string) => kind === 'xlsx' ? 'csv' : ['pdf', 'docx', 'pptx', 'html', 'markdown', 'csv'].includes(kind) ? kind : 'text'
export type ReferenceFile = { classList?: import('../utils/classListReport').ClassListReport; title: string; text: string; fileName: string; kind: string; sourceType: string; raw?: string; syllabus?: ReturnType<typeof import('../utils/syllabusParser.js').parseSyllabusText>; unreadablePages?: number[]; teachingLoad?: import('../utils/teachingLoad').TeachingLoadDocument }
/** Chat attachments use the same sandboxed extraction as the knowledge library. */
export async function readReferenceFile(file: File, onProgress: (message: string) => void = () => {}, signal?: AbortSignal): Promise<ReferenceFile> {
  if (isImageFile(file)) throw new Error('Image files are not supported. Use a searchable PDF, DOCX, or text file instead.')
  if (/\.xls$/i.test(file.name)) return (await import('./classListReference')).readClassListReference(file, onProgress)
  const report = await extractDocument(file, signal).catch(error => {
    if (error instanceof ApiRequestError && error.code === 'NO_READABLE_TEXT' && (file.type === 'application/pdf' || /\.pdf$/i.test(file.name))) {
      throw new Error('This PDF has no searchable text. Use a searchable PDF, DOCX, or text file instead.')
    }
    throw error
  })
  let text = report.text.trim(), unreadablePages: number[] = []
  let pdfLayout: Awaited<ReturnType<typeof import('../utils/pdfSyllabus.js').readPdfSyllabus>> | undefined
  let outline: import('../utils/syllabusParser.js').OutlineRow[] = []
  if (report.kind === 'pdf') {
    const { readPdfSyllabus } = await import('../utils/pdfSyllabus.js')
    const layout = await readPdfSyllabus(file, onProgress)
    pdfLayout = layout
    text = layout.text; unreadablePages = layout.unreadablePages ?? []; outline = layout.outline
    if (unreadablePages.length) throw new Error(`This PDF has no selectable text on page${unreadablePages.length === 1 ? '' : 's'} ${unreadablePages.join(', ')}. Use a searchable copy or text file instead.`)
  }
  const { parseSyllabusText } = await import('../utils/syllabusParser.js')
  const looksLikeSyllabus = /\b(?:course\s+(?:code|outline|information)|program outcomes)\b/i.test(text) && (/syllab/i.test(file.name) || /course\s+outline|intended\s+learning\s+outcomes/i.test(text))
  let syllabus = looksLikeSyllabus ? parseSyllabusText(text, outline) : undefined
  if (syllabus && pdfLayout) {
    if (pdfLayout.policies) syllabus.sections[5].parsed = pdfLayout.policies
    if (pdfLayout.institutionalContext) syllabus.sections[2].parsed.institutionalContext = pdfLayout.institutionalContext
    syllabus.provenance = pdfLayout.provenance
    syllabus.warnings = pdfLayout.warnings
  }
  if (syllabus && report.kind === 'docx' && file.size <= 2_000_000) {
    const { parseSyllabusFile } = await import('../utils/syllabusParser.js')
    syllabus = await parseSyllabusFile(file, onProgress)
  }
  // Plain-text tables are also kept exactly as written, so class lists keep their columns and tabs.
  const raw = report.kind === 'csv' || report.kind === 'text' ? (await file.text()).slice(0, 400_000) : undefined
  if (pdfLayout?.teachingLoad && text.length > 400000) throw new Error('This teaching-load document exceeds 400,000 characters. Split it before importing; no rows were saved.')
  // The College's Excel schedule is read cell by cell on this device; an unreadable workbook stays a plain attachment.
  let workbookLoad: import('../utils/teachingLoad').TeachingLoadDocument | undefined
  if (report.kind === 'xlsx') {
    onProgress('Reading the Excel schedule…')
    const [{ readWorkbookFile, readLoadWorkbook }, { CURRENT_TERM }] = await Promise.all([import('../utils/loadWorkbook'), import('../utils/teachingLoad')])
    workbookLoad = await readWorkbookFile(file).then(sheets => readLoadWorkbook(sheets, file.name, CURRENT_TERM)).catch(() => undefined)
  }
  const teachingLoad = pdfLayout?.teachingLoad ?? workbookLoad
  return { title: file.name.slice(0, 160), text: text.slice(0, pdfLayout?.teachingLoad ? 400000 : 150000), fileName: file.name.slice(-255), kind: report.kind, sourceType: sourceTypeFor(report.kind), raw, syllabus, unreadablePages,teachingLoad }
}

export async function askPulse(input: Partial<ChatInput> & { message: string }, signal?: AbortSignal): Promise<AiAnswer> {
  if (needsSystemAnswer(input.message, input.task)) return aiRequest<AiAnswer>('system-chat', 'POST', { ...input, allowWeb: explicitWebRequest(input.message) }, signal)
  return aiRequest<AiAnswer>('chat', 'POST', input, signal)
}

export type CourseDraft = Awaited<ReturnType<typeof import('./rag/courseware').draftCoursewareAgents>>
export async function syllabusSources<T={sources:import('../../server/sources/contracts').SourceStatus[]}>(operation:Record<string,unknown>,signal?:AbortSignal) {
  return aiRequest<T>('syllabus-sources','POST',operation,signal)
}
export type ImportedReference={reference:import('../../server/sources/contracts').SourceReference;snapshot:import('../../server/sources/contracts').SourceSummary|null;missing:string[];message?:string;titleOrigin?:string;reused?:boolean}
export const importSyllabusReference=(operation:Record<string,unknown>,signal?:AbortSignal)=>syllabusSources<ImportedReference>(operation,signal)
export const indexSyllabusReference=(id:string,course?:string,signal?:AbortSignal)=>syllabusSources<{indexed:true;documentId:string;duplicate:boolean;chunks:number;searchMode:'keyword'}>({operation:'index',id,...(course?{course}:{})},signal)
/** Links that gave no text a moment ago. Drafting several topics in a row must not wait for the same dead page each time; an explicit read always tries again. */
const unreadLinks=new Map<string,{until:number;source:import('../../server/sources/contracts').SourceStatus}>()
const UNREAD_FOR=15*60_000
type SourceRow=import('../../server/sources/contracts').SourceStatus
const linkKey=(key:string)=>sessionVersion+':'+key
/** Opens one reference and remembers for a while when it gave no text. */
async function readSource(source:SourceRow,refresh:boolean,signal?:AbortSignal):Promise<SourceRow> {
  const result=await syllabusSources({operation:'read',references:[source.reference],refresh},signal)
  for(const row of result.sources)if(row.snapshot)unreadLinks.delete(linkKey(row.key));else unreadLinks.set(linkKey(row.key),{until:Date.now()+UNREAD_FOR,source:row})
  return result.sources.find(row=>row.key===source.key)||source
}
export async function prepareSyllabusSources(references:import('./rag/syllabusReferences').SyllabusReference[],signal?:AbortSignal,refresh=false,readLinks=true,skipRecent=false) {
  if(!references.length)return []
  let sources=(await syllabusSources({operation:'list',references},signal)).sources
  if(skipRecent)sources=sources.map(source=>{const recent=unreadLinks.get(linkKey(source.key));return !source.snapshot&&recent&&recent.until>Date.now()?recent.source:source})
  const pending=sources.filter(source=>refresh||!source.snapshot&&!(skipRecent&&unreadLinks.get(linkKey(source.key))?.source===source))
  if(readLinks)for(const waiting of pending){
    signal?.throwIfAborted()
    const read=await readSource(waiting,refresh,signal)
    sources=sources.map(source=>source.key===read.key?read:source)
  }
  return sources
}
/** The server takes a limited number of source requests a minute, so a long list waits instead of failing. */
async function whenAllowed<T>(task:()=>Promise<T>,signal?:AbortSignal):Promise<T> {
  for(let waits=0;;waits++)try{return await task()}
  catch(failure){
    if(signal?.aborted||waits>=2||(failure as ApiRequestError).status!==429)throw failure
    await new Promise(resolve=>setTimeout(resolve,Math.min(60,(failure as ApiRequestError).retryAfterSeconds||5)*1000))
    signal?.throwIfAborted()
  }
}
/** Reads the references of a saved syllabus one after another, keeps what has readable text and indexes it for private search.
 * A reference that cannot be opened never stops the others. No AI request is made. */
export async function readSyllabusReferences({syllabus,references,refresh=false,signal,onProgress}:{syllabus:{courseCode?:string};references:import('./rag/syllabusReferences').SyllabusReference[];refresh?:boolean;signal?:AbortSignal;onProgress?:(progress:{done:number;total:number;sources:SourceRow[]})=>void}):Promise<SourceRow[]> {
  if(!references.length)return []
  const session=sessionVersion,rows=(await whenAllowed(()=>syllabusSources({operation:'list',references},signal),signal)).sources
  for(let done=0;done<rows.length;done++){
    onProgress?.({done,total:rows.length,sources:rows.slice(0,done)})
    signal?.throwIfAborted()
    if(session!==sessionVersion)throw new ApiRequestError('The account changed while the references were being read.',409,'SESSION_CHANGED')
    let row=rows[done]!
    if(refresh||!row.snapshot)try{row=await whenAllowed(()=>readSource(row,refresh,signal),signal)}
    catch(failure){
      signal?.throwIfAborted()
      const {status,message}=failure as ApiRequestError
      // A problem with this page alone; sign-in, limit and connection problems would meet the next page too.
      if(!(status===504||status>=400&&status<500&&![401,403,408,429].includes(status)))throw failure
      row={...row,status:'unavailable',message}
    }
    const kept=row.snapshot
    if(kept&&!row.metadataOnly)try{await whenAllowed(()=>indexSyllabusReference(kept.id,syllabus.courseCode,signal),signal)}
    catch(failure){signal?.throwIfAborted();row={...row,message:'Retained, but knowledge indexing failed: '+(failure as Error).message}}
    rows[done]=row
  }
  onProgress?.({done:rows.length,total:rows.length,sources:rows})
  return rows
}
export async function downloadRetainedSource(id:string) {
 const result=await aiRequest<{name:string;mime:string;base64:string;sha256:string}>('syllabus-sources','POST',{operation:'open',id})
 const bytes=Uint8Array.from(atob(result.base64),char=>char.charCodeAt(0))
 const sha=await crypto.subtle.digest('SHA-256',bytes);if([...new Uint8Array(sha)].map(byte=>byte.toString(16).padStart(2,'0')).join('')!==result.sha256)throw new Error('The retained file checksum did not match. Download was stopped.')
 const {downloadBlob}=await import('../utils/syllabusFiles');downloadBlob(new Blob([bytes],{type:result.mime}),result.name)
}
export async function generateCoursewareParts(input:CourseInput,signal?:AbortSignal,types?:('material'|'activity'|'assessment')[],options:{completed?:import('./rag/courseware').StepResult[];onPart?:(results:import('./rag/courseware').StepResult[])=>Promise<void>;onProgress?:(completed:number,total:number,key:string)=>void;keepPartial?:boolean}={}) {
  const [{coursewarePlan,COURSEWARE_PLAN_VERSION},{draftCoursewareStep,assembleCourseware,outlineOnly}]=await Promise.all([import('./rag/coursewarePlan'),import('./rag/courseware')])
  const results:Awaited<ReturnType<typeof draftCoursewareStep>>[]=[...(options.completed||[])]
  const plan=coursewarePlan(input).filter(part=>!types||types.includes(part.type))
  const needsReference=Boolean(input.sections?.length)&&!input.allowLimitedSources&&!outlineOnly(input.request)
  if(!input.topicAssessment&&needsReference&&!input.syllabusReferences?.length)throw new ApiRequestError('Add and retain a readable reference before generating this outline.',422,'SOURCE_REQUIRED')
  let failed:unknown
  let sourceWarning=''
  if(!input.topicAssessment&&input.syllabusReferences?.length&&plan.some(part=>!results.some(result=>result.step.key===part.key))){
    options.onProgress?.(results.length,plan.length,'sources')
    try{const sources=await prepareSyllabusSources(input.syllabusReferences.map(ref=>({url:'',authors:'',year:'',publisher:'',...ref})),signal,false,true,true);if(typeof window!=='undefined')window.dispatchEvent(new CustomEvent('edupulse-sources-updated',{detail:{sources,sessionVersion:aiSessionVersion()}}));if(needsReference&&!sources.some(source=>source.snapshot&&!source.metadataOnly))throw new ApiRequestError('Read or attach a usable reference before generating this outline. No reference contents were available.',422,'SOURCE_NOT_READY');if(sources.some(source=>!source.snapshot||source.metadataOnly))sourceWarning='Some syllabus references could not be read. Only actual retrieved passages can support citations.'}
    catch(error){signal?.throwIfAborted();if(needsReference)throw error;sourceWarning='Syllabus source retention was unavailable. No unread book or linked-page contents are claimed.'}
  }
  for(const part of plan) {
    signal?.throwIfAborted()
    if(results.some(result=>result.step.key===part.key))continue
    options.onProgress?.(results.length,plan.length,part.key)
    const generatedTeaching=[input.generatedTeaching||'',...results.filter(result=>!part.sectionId||result.step.sectionId===part.sectionId).flatMap(result=>[...result.content.material?.sections||[],...result.content.activity?.sections||[]].map(section=>section.heading+'\n'+section.body))].join('\n\n').slice(0,18000)
    const scoped={...input,requireSourcePassages:true as const,...(part.type==='assessment'?{generatedTeaching}:{}),planVersion:COURSEWARE_PLAN_VERSION,stepKey:part.key}
    try {
      results.push({...await aiRequest<Awaited<ReturnType<typeof draftCoursewareStep>>>('courseware','POST',scoped,signal),step:part})
    } catch(error) {
      signal?.throwIfAborted()
      // Only model-content failures can move on to another independently planned part.
      // Auth, quota, network, timeout and save failures stop further spending immediately.
      if(!options.onPart&&!options.keepPartial||!['INVALID_GENERATION','MODEL_TOKEN_LIMIT','INCOMPLETE_COURSEWARE'].includes((error as {code?:string}).code||''))throw error
      failed=error;continue
    }
    // Wait for durable acknowledgement before spending inference on the next part.
    signal?.throwIfAborted()
    await options.onPart?.([...results])
  }
  // Most of a lesson is worth reviewing; what could not be written is named, never hidden.
  const unwritten=plan.filter(part=>!results.some(result=>result.step.key===part.key))
  if(failed&&!(options.keepPartial&&results.length>=unwritten.length))throw failed
  const assembled=assembleCourseware(input,results,types,Boolean(failed))
  if(failed)sourceWarning=['Not written yet: '+unwritten.flatMap(part=>part.topics).join('; ').slice(0,600)+'. Generate again or add this part yourself before checking the draft.',sourceWarning].filter(Boolean).join(' ')
  if(sourceWarning){assembled.warning=[assembled.warning,sourceWarning].filter(Boolean).join(' ');for(const review of Object.values(assembled.reviews))if(review)review.warning=[review.warning,sourceWarning].filter(Boolean).join(' ')}
  return assembled
}
export async function generateCourseDraft(input:CourseInput,signal?:AbortSignal):Promise<CourseDraft> {
  const result=await generateCoursewareParts(input,signal)
  if(!result.content.material)throw new Error('The complete lesson did not finish. Existing courseware was preserved.')
  return {...result,content:{...result.content,material:result.content.material}}
}
