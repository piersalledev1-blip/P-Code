import { expect, test } from "bun:test"
import { isOpenCodeQuotaError, isOpenCodeAccountPoolExhausted, rotateOpenCodeAccount, quotaResetLabel } from "../src/plugin/provider/opencode-account-failover"

test("recognises daily free-message exhaustion without treating generic throttles as account quota", () => {
  expect(isOpenCodeQuotaError(429, "You've used today's free message. It resets at 8:31 p.m.")).toBe(true)
  expect(isOpenCodeQuotaError(429, '{"error":{"type":"FreeUsageLimitError"}}')).toBe(true)
  expect(isOpenCodeQuotaError(429, "Too many requests; retry in 10 seconds")).toBe(false)
  expect(isOpenCodeQuotaError(403, "Invalid API key")).toBe(false)
  expect(isOpenCodeQuotaError(402, "Payment required")).toBe(false)
})

test("cycles through three accounts, returns to the starting account once, then exhausts", () => {
  const ids = ["account-1", "account-2", "account-3"]
  const first = rotateOpenCodeAccount(ids, "account-1")!
  expect(first.targetID).toBe("account-2")
  const second = rotateOpenCodeAccount(ids, "account-2", first.cycle)!
  expect(second.targetID).toBe("account-3")
  const third = rotateOpenCodeAccount(ids, "account-3", second.cycle)!
  expect(third.targetID).toBe("account-1")
  expect(third.returningToFirst).toBe(true)
  const fourth = rotateOpenCodeAccount(ids, "account-1", third.cycle)!
  expect(fourth.exhausted).toBe(true)
  expect(fourth.targetID).toBeUndefined()
})

test("rotation preserves the account that began the cycle even when it was not account one", () => {
  const ids = ["account-1", "account-2", "account-3"]
  const first = rotateOpenCodeAccount(ids, "account-2")!
  const second = rotateOpenCodeAccount(ids, "account-3", first.cycle)!
  const third = rotateOpenCodeAccount(ids, "account-1", second.cycle)!
  expect(third.targetID).toBe("account-2")
  expect(third.returningToFirst).toBe(true)
})

test("shows provider reset time from retry-after or the quota message", () => {
  expect(quotaResetLabel(undefined, "Daily free message resets at 8:31 p.m.")).toBe("8:31 p.m.")
  expect(quotaResetLabel(60_000, "", 0)).toMatch(/^at /)
})


test("distinguishes account-pool exhaustion from an individual account quota retry", () => {
  expect(isOpenCodeAccountPoolExhausted("All 3 OpenCode accounts have been tried and the daily free-message quota is still exhausted.")).toBe(true)
  expect(isOpenCodeAccountPoolExhausted("OpenCode account 1 reached its daily free-message limit. Switching to account 2.")).toBe(false)
})
