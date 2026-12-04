import { expect, test } from "bun:test"
import { isPiersalleProvider, popularProviders } from "./order"

test("OpenCode Console is available as a first-class Piersalle provider", () => {
  expect(popularProviders).toContain("opencode")
  expect(isPiersalleProvider("opencode")).toBe(true)
})

test("OpenCode is the first Piersalle provider", () => {
  expect(popularProviders[0]).toBe("opencode")
})
