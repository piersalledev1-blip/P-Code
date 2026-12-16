import type { SessionError } from "@opencode/schema/session-error"

/** Only quota/rate-limit and temporary provider-capacity failures trigger cross-provider failover. */
export function isProviderLimitError(error: SessionError.Error) {
  const message = error.message.toLowerCase()
  return (error.status === 402 && /quota|free.?message|usage limit/.test(message)) ||
    error.status === 429 ||
    (error.status === 503 && /overload|capacity|temporarily unavailable/.test(message)) ||
    /rate.?limit|quota|free.?message|usage limit|resource exhausted|too many requests|model overloaded|capacity exceeded/.test(message)
}
