import { ApiError } from './contracts.js'

/** How long an outage usually needs when the provider does not say. A long draft waits this long and goes on. */
export const OUTAGE_SECONDS = 15

/** Keep provider transport failures distinct from programming errors and aborts. */
export function transportFailure(error: unknown, signal: AbortSignal): unknown {
  signal.throwIfAborted()
  if (error instanceof TypeError && /fetch failed/i.test(error.message)) return new ApiError(502, 'PROVIDER_UNAVAILABLE', 'The model provider could not be reached. Check the connection, then try again.', OUTAGE_SECONDS)
  return error
}
