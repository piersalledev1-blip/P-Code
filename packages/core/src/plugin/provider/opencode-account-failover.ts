/** Account-level OpenCode Console quota detection and deterministic OAuth account rotation. */

export interface AccountCycle {
  readonly firstAccountID: string
  readonly attemptedAccountIDs: ReadonlySet<string>
  readonly returnedToFirst: boolean
}

export interface RotationResult {
  readonly cycle: AccountCycle
  readonly targetID?: string
  readonly exhausted: boolean
  readonly returningToFirst: boolean
}

const QUOTA_TEXT =
  /free.?usage.?limit|go.?usage.?limit|insufficient.?quota|quota.?exceeded|daily.{0,50}(?:free )?message.{0,30}limit|(?:free )?message.{0,50}limit.{0,50}daily|you(?:'|’)ve used.{0,40}(?:today'?s )?free messages?|free message limit|usage limit reached/i

/** Do not rotate for generic throttling, authentication failures, or payment errors. */
export function isOpenCodeQuotaError(status: number | undefined, ...texts: string[]) {
  return [402, 403, 429].includes(status ?? 0) && QUOTA_TEXT.test(texts.join("\n"))
}

/** The account plugin sets this marker only after every distinct OAuth account has been exhausted. */
export function isOpenCodeAccountPoolExhausted(message: string) {
  return /^all \d+ opencode accounts have been tried/i.test(message)
}

/** Try every account once, return to the account that began the cycle, then request provider fallback. */
export function rotateOpenCodeAccount(
  accountIDs: readonly string[],
  currentID: string,
  previous?: AccountCycle,
): RotationResult | undefined {
  const currentIndex = accountIDs.indexOf(currentID)
  if (currentIndex < 0 || accountIDs.length < 2) return

  const cycle: AccountCycle = previous ?? {
    firstAccountID: currentID,
    attemptedAccountIDs: new Set(),
    returnedToFirst: false,
  }
  const attempted = new Set(cycle.attemptedAccountIDs)
  attempted.add(currentID)
  const nextCycle: AccountCycle = { ...cycle, attemptedAccountIDs: attempted }
  const next = accountIDs
    .slice(currentIndex + 1)
    .concat(accountIDs.slice(0, currentIndex))
    .find((id) => !attempted.has(id))
  if (next) return { cycle: nextCycle, targetID: next, exhausted: false, returningToFirst: false }

  if (!cycle.returnedToFirst && cycle.firstAccountID !== currentID && accountIDs.includes(cycle.firstAccountID)) {
    return {
      cycle: { ...nextCycle, returnedToFirst: true },
      targetID: cycle.firstAccountID,
      exhausted: false,
      returningToFirst: true,
    }
  }

  return { cycle: nextCycle, exhausted: true, returningToFirst: false }
}

export function quotaResetLabel(retryAfterMs: number | undefined, body: string, now = Date.now()) {
  if (retryAfterMs !== undefined && Number.isFinite(retryAfterMs) && retryAfterMs >= 0) {
    return `at ${new Date(now + retryAfterMs).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}`
  }
  const match = /resets?\s+(?:at\s+)?(\d{1,2}:\d{2}\s*(?:a\.?m\.?|p\.?m\.?))/i.exec(body)
  return match?.[1]
}
