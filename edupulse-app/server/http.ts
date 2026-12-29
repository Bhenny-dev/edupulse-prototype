import {practiceRequest,practiceInput} from './domains/practice.js'
import { topicWork, topicWorkInput } from './domains/topicWork.js'
import { teachingFiles, teachingFileInput } from './domains/teachingFiles.js'
import { contentGenerationRequest, explicitWebRequest, needsSystemAnswer } from '../src/lib/systemChatPolicy.js'
import { operatorFrame } from '../src/agents/requestFrame.js'
import { sharingCommand, syllabusSharing } from './domains/syllabusSharing.js'
import { executeSources, retainLibraryOriginal } from './sources/service.js'
import { sourceCommand } from './sources/contracts.js'
import { randomUUID } from 'node:crypto'
import { createClient } from '@supabase/supabase-js'
import { z } from 'zod'
import { ApiError, COURSEWARE_MAX_ATTEMPTS, DOCUMENT_CHARACTERS, MAX_CHAT_SOURCES, chatInput, courseInput, documentInput, referencesInput, researchInput, type Identity } from './contracts.js'
import { COURSEWARE_PLAN_VERSION } from '../src/lib/rag/coursewarePlan.js'
import { providerStatusQuestion, simpleLookup, systemLookup } from './systemLookup.js'
import { config } from './config.js'
import { invokeModel, providerHealth } from './providers.js'
import { MAX_DOCUMENTS, countLibraryDocuments, deleteDocument, ingest, listDocuments, userDb } from './database.js'
import { runChat, runCoursewareStep, serverDeps } from './graph.js'
import { openLocalSyllabus, patchWorkspace, readWorkspace, saveWorkspace, workspaceInput, workspacePatchInput, WORKSPACE_BYTES } from './workspace.js'
import { connectionCommand, connectionCookie, connectionInput, discoverModels, discoverWorkspaces, workspaceListInput, publicConnection, readConnection, serverConnection } from './connections.js'
import { extractUpload } from './ingest/prepare.js'
import { SANDBOX_LIMITS } from './ingest/sandbox.js'
import { LIMITS as EXTRACTION_LIMITS, SUPPORTED as EXTRACTION_FORMATS } from './ingest/formats.mjs'
import { research } from './rag/search.js'
import { findReferences } from './external/references.js'
import { researchCourse, searchWeb } from './external/web.js'
import { agentRunRow, failedRunRow, recordAgentRun } from './agentRuns.js'
import { AGENT_ORDER, agentReport } from '../src/lib/rag/registry.js'
import { canGenerateCourseware } from '../src/lib/access.js'
import { academicCommand, executeAcademic, classCoursesFrom, managementViewFrom, readAcademic, readInstructorRecords, readManagementProjection } from './domains/academic.js'
import { readStudents } from './domains/students.js'
import { changeLease } from './requestLimits.js'
import { providerOAuth, providerOAuthInput } from './domains/providerOAuth.js'
import { agentMemory, conversationCommand, conversationRecall, executeConversation, readConversations } from './domains/conversations.js'
import { operatorInput, operatorRequest } from './domains/operator.js'
import { isKeyProblem, keepsKeys, keyNotFound, listProviders, loadProviders, providerState, publicKey, recordUse, removeProvider, removeProviderKey, resolveProvider, unreadableKey, updateProviderKey, type SavedProvider } from './providerStore.js'
import { keyModels, providerCommand } from './domains/providerKeys.js'
import { keyName } from '../src/lib/savedKeys.js'
import { checkAppropriateUse } from '../src/lib/rag/policy.js'
import { supportAction, supportFilters, supportIdentity, resolveSupportSubject } from './domains/support.js'
import { isSystemAdminEmail } from '../src/lib/authRoles.js'
import { preferredModel } from './modelLifecycle.js'

export const VERSION = '0.4.0'
const recentAgentRunSchema = z.object({
  id: z.string().uuid(), workflow: z.enum(['chat', 'courseware']),
  outcome: z.enum(['answered', 'quoted-sources', 'insufficient-evidence', 'references', 'declined', 'failed']),
  agents: z.array(z.object({ agent: z.enum(AGENT_ORDER as [typeof AGENT_ORDER[number], ...typeof AGENT_ORDER[number][]]), operation: z.literal('invoke_agent'), steps: z.number().int().min(0).max(100), ms: z.number().int().min(0).max(3600000), status: z.enum(['done', 'skipped', 'fallback', 'revised', 'declined']), goalMet: z.boolean() }).strict()).max(12),
  checkedAt: z.string().datetime(),
}).strict()
/** Request body limits per action (bytes). Uploads are raw file bytes. */
export const BODY_LIMITS: Record<string, number> = { 'syllabus-sources': 2_800_000, workspace: WORKSPACE_BYTES, extract: EXTRACTION_LIMITS.bytes, documents: 3_600_000, conversations: 200_000, operator: 330_000, courseware:330_000,
  // Dean intake batches (accounts, loads, lists) need the same ceiling the handler enforces at http.ts.
  academic: 600_000,
  // Four 18,000-character sources plus twelve 5,000-character history turns fit with room for JSON escaping.
  chat: 400_000, 'system-chat': 400_000 }
export const bodyLimit = (action: string | null) => BODY_LIMITS[action || ''] ?? 100_000
const ACTION_METHODS: Record<string, string[]> = { 'system-chat': ['POST'], 'teaching-files': ['POST'], 'topic-work': ['POST'], practice:['POST'], syllabi: ['POST'], 'syllabus-sources': ['POST'], support: ['GET', 'POST'], health: ['GET'], providers: ['GET', 'POST', 'DELETE'], 'provider-oauth': ['POST'], 'provider-test': ['POST'], 'provider-workspaces': ['POST'], conversations: ['GET', 'POST'], operator: ['POST'], context: ['POST'], references: ['POST'], 'web-search': ['POST'], extract: ['POST'], chat: ['POST'], courseware: ['POST'], documents: ['GET', 'POST', 'DELETE'], workspace: ['GET', 'PUT'], academic: ['GET', 'POST'], students: ['GET'] }
export const allowedMethods = (action: string) => Object.hasOwn(ACTION_METHODS, action) ? ACTION_METHODS[action] : undefined
const buckets = new Map<string, { count: number; until: number }>()
const active = new Set<string>()

export async function authenticate(request: Request): Promise<Identity> {
  const authorization = request.headers.get('authorization')
  if (authorization) {
    if (!authorization.startsWith('Bearer ') || authorization.length > 8192) throw new ApiError(401, 'INVALID_SESSION', 'Please sign in again.')
    const c = config()
    if (!c.supabaseUrl || !c.supabaseKey) throw new ApiError(503, 'AUTH_UNAVAILABLE', 'Authentication is not configured.')
    const token = authorization.slice(7)
    const client = createClient(c.supabaseUrl, c.supabaseKey, { auth: { persistSession: false }, global: { fetch: (url, init) => fetch(url, { ...init, signal: AbortSignal.timeout(6000) }) } })
    const { data, error } = await client.auth.getUser(token)
    if (error || !data.user) throw new ApiError(401, 'INVALID_SESSION', 'Your session could not be verified. Please sign in again.')
    const role = data.user.app_metadata?.role
    if (!['admin', 'dean', 'associate_dean', 'instructor', 'student'].includes(role) ||
        (role === 'admin' && (!isSystemAdminEmail(data.user.email) ||
          !data.user.app_metadata?.providers?.includes('google')))) {
      throw new ApiError(403, 'ROLE_NOT_ASSIGNED', 'This account has no EduPulse role. Contact the administrator.')
    }
    if (data.user.app_metadata?.suspended === true) throw new ApiError(403, 'ACCOUNT_SUSPENDED', 'This account is suspended. Contact the Dean of the College of Information Technology.')
    return { id: data.user.id, role, token, local: false, name: data.user.user_metadata?.full_name || data.user.email?.split('@')[0], email: data.user.email?.toLowerCase() }
  }
  if (!config().hosted && process.env.LOCAL_WORKSPACE_MODE === 'true') return { id: 'local-workspace', role: 'instructor', local: true }
  return { id: 'public-guest', role: 'guest', local: false }
}

export function enforceOrigin(request: Request) {
  const origin = request.headers.get('origin')
  const url = new URL(request.url)
  if (!config().hosted && process.env.LOCAL_WORKSPACE_MODE === 'true' && !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)) throw new ApiError(403, 'HOST_REJECTED', 'Local workspace requests must use localhost.')
  if (origin && origin !== url.origin) throw new ApiError(403, 'ORIGIN_REJECTED', 'Cross-origin requests are not allowed.')
}

function json(data: unknown, status = 200, cookie?: string) {
  return Response.json(data, { status, headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', ...(cookie ? { 'Set-Cookie': cookie } : {}) } })
}

/** A display-safe file name: last path segment, no control or reserved characters. */
export function safeFileName(header: string | null) {
  let name = ''
  try { name = decodeURIComponent(header || '') } catch { name = '' }
  // oxlint-disable-next-line no-control-regex -- removing control characters is the purpose of this pattern
  name = name.split(/[\\/]/).pop()!.replace(/[\u0000-\u001f\u007f<>:"|?*]/g, '').trim().slice(-255)
  if (!name || !/\.[a-z0-9]{1,8}$/i.test(name)) throw new ApiError(400, 'FILE_NAME_REQUIRED', 'Upload a file with its original name and extension.')
  return name
}

async function readJson(request: Request, limit: number): Promise<unknown> {
  const tooLarge = () => new ApiError(413, 'BODY_TOO_LARGE', `The request exceeds ${Math.round(limit / 1000)} KB. Use a smaller document.`)
  const declared = Number(request.headers.get('content-length'))
  if (Number.isFinite(declared) && declared > limit) throw tooLarge()
  const reader = request.body?.getReader()
  if (!reader) throw new ApiError(400, 'INVALID_JSON', 'Request body must be valid JSON.')
  const chunks: Buffer[] = []
  let size = 0
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      size += value.byteLength
      if (size > limit) {
        await reader.cancel().catch(() => undefined)
        throw tooLarge()
      }
      chunks.push(Buffer.from(value))
    }
  } finally { reader.releaseLock() }
  try { return JSON.parse(Buffer.concat(chunks, size).toString('utf8')) } catch { throw new ApiError(400, 'INVALID_JSON', 'Request body must be valid JSON.') }
}

export async function handleRequest(request: Request): Promise<Response> {
  const requestId = randomUUID()
  let activeId: string | undefined
  let leaseIdentity: Identity | undefined
  let usedKey: SavedProvider | undefined
  let authenticatedIdentity: Identity | undefined
  let action = 'unknown'
  try {
    enforceOrigin(request)
    action = new URL(request.url).searchParams.get('action') || 'health'
    const methods = allowedMethods(action)
    if (!methods) throw new ApiError(404, 'NOT_FOUND', 'Unknown API action.')
    if (!methods.includes(request.method)) return new Response(null, { status: 405, headers: { Allow: methods.join(', '), 'Cache-Control': 'no-store' } })
    const identity = await authenticate(request)
    authenticatedIdentity = identity
    if (action === 'support') {
      if (request.method === 'GET') {
        const query=new URL(request.url).searchParams
        return json(query.has('subject')?await resolveSupportSubject(identity,query.get('subject')||'',request.signal):await supportAction(identity, 'accounts', supportFilters.parse(Object.fromEntries(query)),request.signal))
      }
      const command = z.object({ id: z.string().uuid(), operation: z.enum(['enter','leave']) }).parse(await readJson(request, 2000))
      const subject = await supportIdentity(identity, command.id)
      return json(await supportAction(subject, command.operation))
    }
    const effective = ['system-chat','teaching-files','practice','syllabi','academic','workspace','chat','courseware','operator','context','web-search','students','syllabus-sources'].includes(action) ? await supportIdentity(identity, request.headers.get('X-EduPulse-Subject'), request.signal) : identity
    let chatBody: ReturnType<typeof chatInput.parse> | undefined
    let operatorBody: ReturnType<typeof operatorInput.parse> | undefined
    let courseBody:ReturnType<typeof courseInput.parse>|undefined
    let lookupFallback: Awaited<ReturnType<typeof systemLookup>> = null
    const searchLimit = () => {
      const key = `${identity.id}:system-search`, now = Date.now()
      for (const [old, value] of buckets) if (value.until < now) buckets.delete(old)
      const slot = buckets.get(key) || { count: 0, until: now + 60000 }
      if (slot.count >= 60) throw new ApiError(429, 'RATE_LIMIT', 'Please wait before repeating this search.')
      slot.count++; buckets.set(key, slot)
    }
    const systemAnswer = async (input:ReturnType<typeof chatInput.parse>,allowWeb:boolean) => {
      const providerStatus=providerStatusQuestion(input.message)
      if(!providerStatus||input.attachments.length||input.documentIds.length) return systemLookup(input,identity,effective,AbortSignal.any([request.signal,AbortSignal.timeout(25000)]),{force:true,allowWeb})
      // Provider status belongs to the signed-in account, including in an Admin
      // support view. Pass display-safe metadata only; never send a key to chat.
      const records=await listProviders(identity)
      const selected=records.find(row=>row.active)?.connection||(!identity.token&&!identity.local?readConnection(request,identity):undefined)
      return systemLookup(input,identity,effective,AbortSignal.any([request.signal,AbortSignal.timeout(25000)]),{
        force:true,allowWeb,
        providerStatus:{
          records:records.map(({provider,connection,active,label,unreadable})=>({provider,model:connection?.model||'',...(connection?.testedAt?{testedAt:connection.testedAt}:{}),active,...(label?{label}:{}),...(unreadable?{unreadable}:{})})),
          ...(selected?{selected:{provider:selected.provider,model:selected.model,...(selected.testedAt?{testedAt:selected.testedAt}:{})}}:{}),
        },
      })
    }
    if (action === 'system-chat') {
      searchLimit()
      const {allowWeb,...input}=chatInput.extend({allowWeb:z.boolean().default(false)}).parse(await readJson(request,bodyLimit(action)))
      return json(await systemAnswer(input,allowWeb))
    }
    if (action === 'chat') {
      chatBody=chatInput.parse(await readJson(request,bodyLimit(action)))
      // A workspace-buddy conversation is a general persona exchange; it reaches the
      // model even when it opens with "how" or "what". Record questions still take
      // the System Search path.
      if (needsSystemAnswer(chatBody.message,chatBody.task)) {
        searchLimit()
        const answer=await systemAnswer(chatBody,explicitWebRequest(chatBody.message))
        return json(answer)
      }
      if (simpleLookup(chatBody)) {
        const key=`${identity.id}:system-search`, now=Date.now()
        for (const [old,value] of buckets) if(value.until<now) buckets.delete(old)
        const slot=buckets.get(key)||{count:0,until:now+60000}
        if(slot.count>=60) throw new ApiError(429,'RATE_LIMIT','Please wait before repeating this search.')
        slot.count++;buckets.set(key,slot)
        const lookupStarted=Date.now()
        const answer=await systemLookup(chatBody,identity,effective,AbortSignal.any([request.signal,AbortSignal.timeout(25000)]))
        if(answer) {
          const stage=answer.trace.find(item=>item.node==='system-search');if(stage) stage.ms=Date.now()-lookupStarted
          answer.agentReport=agentReport(answer.trace,{mode:answer.mode,verification:answer.verification,sources:answer.sources.length})
        }
        if(answer && !answer.lookup?.canGenerate) {
          if (chatBody.conversationId && identity.role!=='guest' && answer.mode!=='declined') await agentMemory(identity,chatBody.conversationId,effective.id,answer).catch(()=>{})
          await recordAgentRun(identity,agentRunRow(identity,'chat',answer,Date.now()-lookupStarted))
          return json(answer)
        }
        lookupFallback=answer
      }
    }
    // Deny unsupported account roles before reading any AI credentials/store.
    if (action === 'courseware' && effective.role !== 'guest' && !canGenerateCourseware(effective.role)) throw new ApiError(403, 'FORBIDDEN', 'Courseware generation requires an instructor account or the system admin instructor view. Preview drafts require your own provider connection.')
    if(action==='courseware') {
      courseBody=courseInput.parse(await readJson(request,bodyLimit(action)))
      if(!courseBody.stepKey||courseBody.planVersion!==COURSEWARE_PLAN_VERSION)throw new ApiError(409,'CLIENT_UPDATE_REQUIRED','Reload EduPulse before generating courseware to use the current resumable outline plan. Existing content was preserved.')
    }
    if (action === 'syllabus-sources') {
      const command=sourceCommand.parse(await readJson(request,bodyLimit(action))),key=`${identity.id}:source-reader`,now=Date.now()
      const citationRead=command.operation==='indexed-citation'||command.operation==='open'
      if (!citationRead&&(!['instructor','admin'].includes(effective.role) || !['instructor','admin'].includes(identity.role))) throw new ApiError(403,'FORBIDDEN','Use an instructor view to manage your private teaching sources.')
      if (citationRead&&identity.role==='guest') throw new ApiError(401,'SIGN_IN_REQUIRED','Sign in to open a private source.')
      const bucket=buckets.get(key);if(bucket&&bucket.until>now&&bucket.count>=60)throw new ApiError(429,'RATE_LIMIT','Wait before reading more source requests. Retained copies remain available.',60)
      buckets.set(key,{count:bucket&&bucket.until>now?bucket.count+1:1,until:bucket&&bucket.until>now?bucket.until:now+60000})
      if(['read','attach','remove','import-link','import-file','index'].includes(command.operation)){if(active.has(key))throw new ApiError(429,'REQUEST_IN_PROGRESS','A source update is already running. Wait for it to finish.');active.add(key);activeId=key}
      return json(await executeSources(identity,command,AbortSignal.any([request.signal,AbortSignal.timeout(90000)])))
    }
    if (action === 'students') return json(await readStudents(effective,new URL(request.url)))
    if (action === 'operator') {
      const input = operatorInput.parse(await readJson(request, bodyLimit(action)))
      if (input.operation === 'plan') return json({ clarification: 'Name the page, course or record you want to open. EduPulse uses system navigation and search for these requests.', generated: false })
      if (!contentGenerationRequest(input.message, 'auto', Boolean(input.editor)) && !operatorFrame(input)) throw new ApiError(400, 'CONTENT_REQUEST_REQUIRED', 'AI is available for explicit educational content authoring. Use System Search or name a page for other requests.')
      operatorBody = input
    }
    if (action === 'topic-work') {
      if (request.headers.has('X-EduPulse-Subject')) throw new ApiError(403, 'FORBIDDEN', 'Open your own account to access class work.')
      return json(await topicWork(identity, topicWorkInput.parse(await readJson(request, 40000))))
    }
    if (action === 'teaching-files') return json(await teachingFiles(identity, effective, teachingFileInput.parse(await readJson(request, 5000))))
    if (action === 'conversations') {
      const url = new URL(request.url), query = url.searchParams.get('q')
      if (query && query.length > 4000) throw new ApiError(400, 'INVALID_INPUT', 'Use a shorter conversation search.')
      return request.method === 'GET' ? json(query ? await conversationRecall(identity, query, url.searchParams.get('id') || undefined) : await readConversations(identity, url.searchParams.get('id'))) : json(await executeConversation(identity, conversationCommand.parse(await readJson(request, bodyLimit(action)))))
    }
    if (action === 'syllabi') return json(await syllabusSharing(effective, sharingCommand.parse(await readJson(request, 5000))))
    if (action === 'academic') {
      if (request.method === 'GET') {
        const managementTerm = request.headers.get('x-edupulse-management-term')
        const managementView = request.headers.get('x-edupulse-academic-view')
        if (managementTerm === null && (managementView === 'instructor' || managementView === 'class')) {
          return json(await readInstructorRecords(effective, classCoursesFrom(request.headers.get('x-edupulse-academic-classes')), managementView === 'class', request.signal))
        }
        return json(managementTerm === null
          ? await readAcademic(effective, request.signal)
          : await readManagementProjection(effective, managementViewFrom(managementView), managementTerm, request.signal))
      }
      // Dean intake batches (accounts, loads, lists) are larger; an announcement (5,000 characters and up to ten
      // links) gets 32 KB; every other command keeps the 5 KB cap.
      const body = await readJson(request, 600_000) as { operation?: unknown }
      const cap = ['announcement', 'student-records'].includes(String(body?.operation)) ? 32_000 : 5000
      if (!['dean', 'import'].includes(String(body?.operation)) && Buffer.byteLength(JSON.stringify(body)) > cap) throw new ApiError(413, 'BODY_TOO_LARGE', `The request exceeds ${cap / 1000} KB. Use a smaller document.`)
      return json(await executeAcademic(effective, academicCommand.parse(body)))
    }
    if (action === 'workspace') {
      if (request.method === 'GET') {
        const query = new URL(request.url).searchParams
        const source = query.get('originalSyllabus')
        if (source !== null) return json(await openLocalSyllabus(effective, source, query.get('checksum') || ''))
        const known = query.get('known')
        return json(await readWorkspace(effective, known !== null && /^\d{1,9}$/.test(known) ? Number(known) : undefined, request.signal))
      }
      if (!['instructor', 'admin', 'dean', 'associate_dean'].includes(effective.role)) throw new ApiError(403, 'FORBIDDEN', 'Sign in with an academic account to save a workspace.')
      const input = await readJson(request, WORKSPACE_BYTES)
      return json(input && typeof input === 'object' && 'patch' in input ? await patchWorkspace(effective, workspacePatchInput.parse(input)) : await saveWorkspace(effective, workspaceInput.parse(input)))
    }
    if (action === 'providers' && request.method === 'DELETE' && new URL(request.url).searchParams.get('sessionOnly') === 'true') return json({ connection: null, models: [] }, 200, connectionCookie(null))
    const savedKey = await resolveProvider(request, identity)
    // A damaged key stops only the requests that need it. The saved list stays open, because that is where it is replaced.
    if (savedKey?.unreadable && ['health', 'chat', 'courseware', 'operator', 'practice', 'provider-test'].includes(action)) throw unreadableKey(savedKey)
    const personalConnection = savedKey?.connection
    usedKey = savedKey
    /** Remembers that the key answered. A guest's key lives in its cookie, so the note goes there. */
    const keyWorked = async (generated = true, at = Date.now()) => {
      if (!generated || !savedKey?.connection) return undefined
      if (!keepsKeys(identity)) return connectionCookie({ ...savedKey.connection, testedAt: at })
      await recordUse(identity, savedKey, undefined, at)
      return undefined
    }
    // Server credentials are reserved for the local workspace. Hosted users
    // must connect their own key, bound to their verified Supabase account.
    const connection = personalConnection || (identity.local ? serverConnection() : undefined)
    if (lookupFallback && !connection) {
      if(chatBody?.conversationId && identity.role!=='guest') await agentMemory(identity,chatBody.conversationId,effective.id,lookupFallback).catch(()=>{})
      await recordAgentRun(identity,agentRunRow(identity,'chat',lookupFallback,lookupFallback.trace.find(stage=>stage.node==='system-search')?.ms||0))
      return json(lookupFallback)
    }
    if (action === 'providers' && request.method === 'DELETE') {
      const query = new URL(request.url).searchParams
      if (query.has('connection')) await removeProviderKey(identity, connectionCommand.options[0].shape.connectionId.parse(query.get('connection')))
      else await removeProvider(identity, query.has('provider') ? connectionInput.shape.provider.parse(query.get('provider')) : savedKey?.provider)
      return json(keepsKeys(identity) ? await providerState(identity) : { connection: null, models: [] }, 200, connectionCookie(null))
    }
    if (action === 'providers' && request.method === 'GET') {
      const query = new URL(request.url).searchParams, wanted = query.get('connection')
      if (wanted !== null) return json({ models: await keyModels(identity, wanted) })
      let models = connection?.catalog || []
      let active = connection
      let warning: string | undefined
      const own = keepsKeys(identity) ? savedKey : undefined
      // Switching keys outside Settings needs only what is saved, and must also work while the provider is down.
      if (connection && query.get('saved') !== 'true') {
        try {
          models = await discoverModels(connection.provider, connection.apiKey, undefined, undefined, connection.workspaceId, connection.cloudflareAccountId)
          const selected = models.some(model => model.id === connection.model) ? connection.model : connection.model || preferredModel(connection.provider, models) || models[0]!.id
          active = { ...connection, model: selected, catalog: models, catalogSyncedAt: Date.now(), ...(!models.some(model => model.id === connection.model) ? { testedAt: undefined } : {}) }
          if (own) {
            // A change made while the provider answered is newer than this list, so it stays.
            try { await updateProviderKey(identity, own.id, { connection: active }, { seen: own.changedAt }) }
            catch { warning = 'Models were retrieved, but the refreshed list could not be saved. The previous saved configuration remains in place.' }
          }
        } catch (error) {
          warning = error instanceof ApiError ? error.message : 'The provider could not be reached.'
        }
      }
      const state = own ? await providerState(identity) : { connection: publicConnection(active), models, connections: (await listProviders(identity)).map(publicKey) }
      return json({ ...state, ...(savedKey?.unreadable ? { warning: unreadableKey(savedKey).message } : warning ? { warning: `${warning} The saved connection and last-known model list are retained.` } : {}) }, 200, connection && !keepsKeys(identity) ? connectionCookie(active || connection) : undefined)
    }
    if (action === 'health') {
      const health = connection ? await providerHealth(connection) : {
        provider: 'none', model: null, ready: false,
        message: 'Connect a hosted provider in AI & Knowledge to generate content.',
      }
      let database: { ready: boolean; message: string } = { ready: false, message: 'Sign in to check your private library.' }
      if (identity.role !== 'guest') {
        try { const count = await countLibraryDocuments(identity, request.signal); database = { ready: true, message: `${count} documents in your library.` } }
        catch { database = { ready: false, message: 'Private library is unavailable. Database connection or migration needs attention.' } }
      }
      let recentAgentRun = null
      if (identity.token && identity.role !== 'guest') {
        try {
          const { data, error } = await userDb(identity).rpc('edupulse_my_recent_agent_run')
          if (!error && data) {
            const parsed = recentAgentRunSchema.safeParse(data)
            if (parsed.success) recentAgentRun = parsed.data
          }
        } catch { /* Agent history is optional; service health stays available during migration or network recovery. */ }
      }
      return json({
        version: VERSION, ...health, connection: savedKey && keepsKeys(identity) ? publicKey(savedKey) : publicConnection(connection), database: { ...database, kind: config().database },
        pipeline: { retrieval: 'PostgreSQL full-text with deterministic keyword ranking; no on-device models', extraction: { formats: EXTRACTION_FORMATS, maxBytes: EXTRACTION_LIMITS.bytes, sandbox: `worker thread · ${SANDBOX_LIMITS.heapLimitMb} MB heap · ${SANDBOX_LIMITS.timeoutMs / 1000} s · empty environment` }, agents: AGENT_ORDER, recentAgentRun },
        identity: { mode: identity.local ? 'local-workspace' : identity.token ? 'authenticated' : 'public-guide', role: identity.role },
        limits: { maxDocuments: MAX_DOCUMENTS, maxDocumentCharacters: DOCUMENT_CHARACTERS, maxUploadBytes: EXTRACTION_LIMITS.bytes, maxAttachments: MAX_CHAT_SOURCES, generationAttempts: COURSEWARE_MAX_ATTEMPTS, requestTimeoutMs: config().timeoutMs }, checkedAt: new Date().toISOString(),
      })
    }
    if (action === 'documents' && identity.role === 'guest') throw new ApiError(401, 'SIGN_IN_REQUIRED', 'Sign in to manage private knowledge. Preview access only includes the public guide.')
    if (action === 'documents' && request.method === 'GET') return json({ documents: await listDocuments(identity) })
    if (action === 'courseware' && !canGenerateCourseware(identity.role) && !(identity.role === 'guest' && personalConnection)) throw new ApiError(403, 'FORBIDDEN', 'Courseware generation requires an instructor account or the system admin instructor view. Preview drafts require your own provider connection.')
    const now = Date.now()
    for (const [key, value] of buckets) if (value.until < now) buckets.delete(key)
    const key = `${identity.id}:${personalConnection?.id || 'default'}`
    request.signal.throwIfAborted()
    const bucket = buckets.get(key) || { count: 0, until: now + 60000 }
    if (config().hosted && identity.token) {
      await changeLease(identity, requestId); leaseIdentity = identity
    } else {
      if (bucket.count >= 20 || active.has(key)) throw new ApiError(429, 'RATE_LIMIT', 'Please wait for the current request to finish, then retry. Limit: 20 requests per minute.')
      bucket.count++; buckets.set(key, bucket)
      active.add(key); activeId = key
    }
    const signal = AbortSignal.any([request.signal, AbortSignal.timeout(config().timeoutMs)])
    if (action === 'extract') {
      // Raw bytes go straight to the sandbox; nothing is stored until the user reviews and indexes the text.
      const fileName = safeFileName(request.headers.get('x-file-name'))
      const bytes = new Uint8Array(await request.arrayBuffer())
      if (bytes.length > EXTRACTION_LIMITS.bytes) throw new ApiError(413, 'FILE_TOO_LARGE', 'Files must be 4 MB or smaller.')
      return json(await extractUpload(bytes, fileName, signal))
    }
    const body = chatBody || courseBody || operatorBody || await readJson(request, bodyLimit(action))
    if(action==='practice'){
      const input=practiceInput.parse(body),result=await practiceRequest(effective,input,connection,signal)
      return json(result,200,await keyWorked(['generate','customize','regenerate'].includes(input.operation)))
    }
    if (action === 'operator') {
      const stepSignal = config().hosted ? AbortSignal.any([signal, AbortSignal.timeout(70000)]) : signal
      const result = await operatorRequest(operatorBody || operatorInput.parse(body), effective, connection, stepSignal)
      return json(result, 200, await keyWorked('generated' in result && Boolean(result.generated)))
    }
    if (action === 'provider-test') {
      z.object({}).strict().parse(body)
      if (!connection) throw new ApiError(400, 'CONNECTION_REQUIRED', 'Save a provider connection and select a model before testing.')
      await invokeModel('This is a connection test. Reply briefly.', 'Reply with exactly OK.', signal, false, connection, 2048)
      const testedAt = Date.now(), cookie = await keyWorked(true, testedAt)
      return json({ tested: true, connection: publicConnection({ ...connection, testedAt }), checkedAt: new Date(testedAt).toISOString() }, 200, cookie)
    }
    if (action === 'provider-oauth') {
      const result = await providerOAuth(request, identity, providerOAuthInput.parse(body))
      return json(result.body, 200, result.cookie)
    }
    if (action === 'provider-workspaces') {
      const input = workspaceListInput.parse(body)
      const row = input.apiKey ? undefined : (await loadProviders(identity)).find(row => input.connectionId ? row.id === input.connectionId : row.provider === 'anthropic')
      if (input.connectionId && !input.apiKey && !row) throw keyNotFound()
      const saved = row?.connection || personalConnection
      const apiKey = input.apiKey || (saved?.provider === 'anthropic' ? saved.apiKey : undefined)
      return json({ workspaces: await discoverWorkspaces(apiKey, signal) })
    }
    if (action === 'providers') {
      const result = await providerCommand(identity, connectionCommand.parse(body), personalConnection)
      return json(result.body, 200, result.cookie)
    }
    if (action === 'context') {
      const input = researchInput.parse(body)
      return json({ ...await research(identity, input.queries, input.focus, input.documentIds, signal), identity: { id: effective.id, role: effective.role, local: effective.local } })
    }
    if (action === 'references') {
      const { topic } = referencesInput.parse(body)
      return json(await findReferences(topic, signal))
    }
    if (action === 'web-search') {
      const { topic, bibliography } = referencesInput.extend({ bibliography: z.boolean().default(false) }).strict().parse(body)
      const decision = checkAppropriateUse(topic, effective.role)
      if (!decision.allowed) throw new ApiError(403, 'ACTION_POLICY', decision.guidance)
      return json(await (bibliography ? researchCourse : searchWeb)(topic, signal, connection))
    }
    if (action === 'documents' && request.method === 'DELETE') {
      const { id } = z.object({ id: z.string().uuid() }).parse(body)
      await deleteDocument(identity, id)
      return json({ deleted: true })
    }
    if (action === 'documents') {
      const {original,...input}=documentInput.parse(body)
      const source=original?await retainLibraryOriginal(identity,{...input,original},signal):undefined
      return json({...await ingest(identity,{...input,source},signal),originalRetained:Boolean(source)},201)
    }
    // Every agent run is recorded for the System Admin console (FR-AGENT-03), including failures.
    const workflow = action === 'courseware' ? 'courseware' as const : 'chat' as const, started = Date.now()
    try {
      let result
      if (workflow === 'courseware') {
        const input=courseInput.parse(body)
        result = { ...await runCoursewareStep(input,effective,signal,connection,Boolean(personalConnection),identity), mode: 'courseware', task: 'courseware' }
      }
      else {
        const input = chatInput.parse(body)
        // Guests get the public guide only and cannot use hosted generation or submit private attachments.
        if (identity.role === 'guest' && !personalConnection && input.attachments.length) throw new ApiError(401, 'SIGN_IN_REQUIRED', 'Sign in to send reference attachments.')
        result = identity.role === 'guest' && !personalConnection ? await runChat(input, identity, signal, serverDeps(identity, undefined)) : await runChat(input, identity, signal, undefined, connection, effective)
      }
      await recordAgentRun(identity, agentRunRow(identity, workflow, result, Date.now() - started))
      return json(result, 200, await keyWorked(['generated', 'courseware'].includes(result.mode)))
    } catch (error) {
      if (!(error instanceof z.ZodError)) await recordAgentRun(identity, failedRunRow(identity, workflow, Date.now() - started))
      throw error
    }
  } catch (error) {
    if (error instanceof z.ZodError) return json({ error: { code: 'INVALID_INPUT', message: 'Some input fields are missing, too long, or invalid.', requestId } }, 400)
    if (error instanceof ApiError) {
      const failed = usedKey?.connection && ['chat', 'courseware', 'operator', 'practice', 'provider-test'].includes(action) ? usedKey : undefined
      const kept = failed && authenticatedIdentity && keepsKeys(authenticatedIdentity) ? failed : undefined
      // A failing key stays in use and keeps its reason. Nothing switches to another key or model.
      if (kept) await recordUse(authenticatedIdentity!, kept, error)
      const message = kept && isKeyProblem(error.code) ? `${keyName(publicKey(kept))}: ${error.message}` : error.message
      // A guest's cookie keeps the credential and loses only its verified mark.
      const invalidateTest = failed?.connection && !kept && ['MODEL_NOT_AVAILABLE', 'MODEL_INCOMPATIBLE', 'PROVIDER_AUTH', 'PROVIDER_CREDITS', 'PROVIDER_KEY_LIMIT', 'PROVIDER_PLAN_REQUIRED', 'PROVIDER_WORKSPACE_REQUIRED', 'EMPTY_RESPONSE'].includes(error.code)
      const response = json({ error: { code: error.code, message, requestId, ...(error.retryAfterSeconds ? { retryAfterSeconds: error.retryAfterSeconds } : {}) } }, error.status, invalidateTest ? connectionCookie({ ...failed.connection!, testedAt: undefined }) : undefined)
      if (error.retryAfterSeconds) response.headers.set('Retry-After', String(error.retryAfterSeconds))
      return response
    }
    if (error instanceof Error && ['TimeoutError', 'AbortError'].includes(error.name)) return json({ error: { code: 'TIMEOUT', message: 'The request was stopped or timed out. Try a smaller request.', requestId } }, 504)
    // Provider/database errors may contain credentials or document text. Never return or log raw exceptions.
    console.error(JSON.stringify({ event: 'ai_request_failed', requestId, action, errorType: error instanceof Error ? error.name : 'Unknown' }))
    return json({ error: { code: 'SERVICE_UNAVAILABLE', message: 'The AI service could not finish this request. Check AI & Knowledge settings and try again.', requestId } }, 503)
  } finally {
    if (activeId) active.delete(activeId)
    if (leaseIdentity) await changeLease(leaseIdentity, requestId, true).catch(() => console.error(JSON.stringify({ event: 'lease_release_failed', requestId })))
  }
}
