import { expect, test } from "bun:test"
import { hasProviderCredentials } from "./auth"

const integrations = [
  { id: "google", connections: [{ type: "credential", id: "cred_google", label: "Personal", method: "key" }] },
  { id: "nvidia", connections: [] },
  { id: "openrouter", connections: [{ type: "env", id: "env_openrouter", name: "OPENROUTER_API_KEY" }] },
] as never

test("a hosted provider without a credential is not treated as connected", () => {
  expect(hasProviderCredentials({ providerID: "nvidia", integrations })).toBe(false)
})

test("a provider with a saved credential is usable", () => {
  expect(hasProviderCredentials({ providerID: "google", integrations })).toBe(true)
})

test("a provider with a detected environment credential is usable", () => {
  expect(hasProviderCredentials({ providerID: "openrouter", integrations })).toBe(true)
})

test("Ollama remains usable without an API key", () => {
  expect(hasProviderCredentials({ providerID: "ollama", integrations })).toBe(true)
})
