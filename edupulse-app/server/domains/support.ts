import { z } from 'zod'
import { ApiError, type Identity } from '../contracts.js'
import { userDb } from '../database.js'

export const supportFilters = z.object({ role: z.enum(['student','instructor','dean','associate_dean']), q: z.string().trim().max(120).default(''), year: z.coerce.number().int().min(1).max(4).optional(), department: z.string().max(150).default(''), program: z.string().max(250).default(''), offset: z.coerce.number().int().min(0).max(100000).default(0) })
export async function supportAction(identity: Identity, operation: string, input: unknown = {}, signal?: AbortSignal) {
  if (identity.local || (!identity.supportActor && identity.role !== 'admin')) throw new ApiError(403, 'SUPPORT_FORBIDDEN', 'Only the verified system admin can select an account.')
  let request=userDb(identity).rpc('edupulse_support_action', { subject: identity.supportActor ? identity.id : null, operation, input })
  if (signal) request=request.abortSignal(signal)
  const { data, error } = await request
  signal?.throwIfAborted()
  if (error && (operation === 'academic.read' || operation === 'academic.read.page') && error.code !== '42501') {
    throw new ApiError(503, 'ACADEMIC_UNAVAILABLE', 'Academic records could not be loaded completely. Retry with the selected Admin view.')
  }
  if (error && operation === 'classroom.command' && (input as {operation?:string})?.operation === 'class-join') {
    if (error.code === '42501') throw new ApiError(403, 'CLASS_JOIN_UNAVAILABLE', 'The selected student account is no longer available for this action.')
    if (error.code === '22023') throw new ApiError(400, 'CLASSROOM_ACTION_FAILED', error.message)
    throw new ApiError(error.code === '40001' ? 409 : 503, 'CLASS_JOIN_UNCONFIRMED', 'The class action could not be confirmed. Check the code again or retry with this student.')
  }
  if (error && operation === 'dean.command' && (input as {action?:string}).action === 'load.import_document') {
    if (error.code === '57014') throw new ApiError(504, 'LOAD_CONFIRM_TIMEOUT', 'The database stopped this import before it finished.')
    if (error.code === '40001') throw new ApiError(409, 'LOAD_REVIEW_CHANGED', error.message)
  }
  if (error?.code === '54000' && operation === 'workspace.patch') throw new ApiError(413, 'WORKSPACE_LIMIT', 'This workspace exceeds 3 MB. Export a backup and remove unused attachments before retrying.')
  if (error) throw new ApiError(error.code === '42501' ? 403 : error.code === '40001' ? 409 : error.code === '22023' ? 400 : 503, 'SUPPORT_UNAVAILABLE', error.code === '42501' ? 'This support action is unavailable for the selected account. Use explicit Admin demonstration controls for labelled learner tests.' : error.code === '40001' ? 'A newer workspace exists. Reload before saving.' : error.code==='22023'?error.message: 'The selected account could not be verified. Return to System Admin and retry.')
  return data
}
/** The header selects a subject, never grants authorization. SQL rechecks the live owner and target on every operation. */
export async function supportIdentity(actor: Identity, id: string | null, signal?: AbortSignal): Promise<Identity> {
  if (!id) return actor
  const result=await resolveSupportSubject(actor,id,signal)
  return { ...actor, id: result.id, role: result.role, supportActor: actor.id, name: result.name, email: result.email }
}
/** Resolving a saved view is read-only; it does not replay an enter/leave command. */
export async function resolveSupportSubject(actor:Identity,id:string,signal?:AbortSignal) {
  if (!z.string().uuid().safeParse(id).success || actor.role !== 'admin' || actor.local) throw new ApiError(403, 'SUPPORT_FORBIDDEN', 'A verified system admin and a valid account are required.')
  return supportAction({ ...actor, id, supportActor: actor.id }, 'subject',{},signal)
}
