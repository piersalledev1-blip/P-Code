import { expect, test } from "bun:test"
import { isProviderLimitError } from "../src/session/runner/provider-limit"

test("quota exhaustion and rate limits trigger cross-provider fallback", () => {
  expect(isProviderLimitError({ type: "provider.quota", status: 402, message: "Account quota is exhausted" })).toBe(true)
  expect(isProviderLimitError({ type: "provider.free-limit", status: 429, message: "Free usage limit reached" })).toBe(true)
  expect(isProviderLimitError({ type: "provider.rate-limit", status: 429, message: "Too many requests" })).toBe(true)
})

test("ordinary payment and authentication errors do not trigger quota fallback", () => {
  expect(isProviderLimitError({ type: "provider.payment", status: 402, message: "Payment required" })).toBe(false)
  expect(isProviderLimitError({ type: "provider.auth", status: 401, message: "Invalid credentials" })).toBe(false)
  expect(isProviderLimitError({ type: "provider.auth", status: 403, message: "Access denied" })).toBe(false)
})
