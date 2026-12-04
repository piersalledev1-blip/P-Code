import { expect, test } from "bun:test"
import type { IntegrationInfo } from "@opencode/client/promise"
import { hasProviderCredentials } from "./auth"

const integrations = [
  {
    id: "google",
    name: "Google",
    methods: [],
    connections: [{ type: "credential", id: "cred_google", label: "Personal", method: "key" }],
  },
  { id: "nvidia", name: "NVIDIA", methods: [], connections: [] },
  {
    id: "openrouter",
    name: "OpenRouter",
    methods: [],
    connections: [{ type: "env", name: "OPENROUTER_API_KEY" }],
  },
] satisfies IntegrationInfo[]

test("a hosted provider without a credential is not treated as connected", () => {
  expect(hasProviderCredentials({ providerID: "nvidia", integrations })).toBe(false)
})

test("a provider with a saved credential is usable", () => {
  expect(hasProviderCredentials({ providerID: "google", integrations })).toBe(true)
})

test("a provider with a detected environment credential is usable", () => {
  expect(hasProviderCredentials({ providerID: "openrouter", integrations })).toBe(true)
})

test("an OpenCode Console OAuth account unlocks the OpenCode model provider", () => {
  const connected = [
    ...integrations,
    {
      id: "opencode",
      name: "OpenCode Console",
      methods: [{ id: "device", type: "oauth", label: "OpenCode Console account" }],
      connections: [{ type: "credential", id: "cred_opencode", label: "Personal", method: "oauth" }],
    },
  ] satisfies IntegrationInfo[]

  expect(hasProviderCredentials({ providerID: "opencode", integrations: connected })).toBe(true)
})

test("Ollama remains usable without an API key", () => {
  expect(hasProviderCredentials({ providerID: "ollama", integrations })).toBe(true)
})
