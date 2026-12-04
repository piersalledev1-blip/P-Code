import { expect, test } from "bun:test"
import { applyConfigPatch } from "@opencode/core/config"
import { Schema } from "effect"
import { Patch } from "@opencode/schema/config"
import { parse } from "jsonc-parser"

const decode = Schema.decodeUnknownSync(Patch)

test("provider default updates preserve unrelated config and provider selections", () => {
  const initial = `{
  // Keep user-authored config intact.
  "shell": "zsh",
  "model": "nvidia/model-a",
  "providers": {
    "nvidia": { "defaultModel": "model-a", "name": "NVIDIA" },
    "openrouter": { "defaultModel": "model-b" }
  }
}
`
  const updated = applyConfigPatch(initial, decode({
    providerDefaults: { google: { defaultModel: "gemini-flash" } },
  }))
  const parsed = parse(updated)
  expect(parsed.shell).toBe("zsh")
  expect(parsed.model).toBe("nvidia/model-a")
  expect(parsed.providers.nvidia).toEqual({ defaultModel: "model-a", name: "NVIDIA" })
  expect(parsed.providers.openrouter.defaultModel).toBe("model-b")
  expect(parsed.providers.google.defaultModel).toBe("gemini-flash")
  expect(updated).toContain("Keep user-authored config intact")
})

test("clearing one provider default does not clear other provider defaults", () => {
  const initial = JSON.stringify({ providers: {
    nvidia: { defaultModel: "model-a" },
    openrouter: { defaultModel: "model-b" },
  } })
  const updated = JSON.parse(applyConfigPatch(initial, decode({
    providerDefaults: { openrouter: { defaultModel: null } },
  })))
  expect(updated.providers.nvidia.defaultModel).toBe("model-a")
  expect(updated.providers.openrouter.defaultModel).toBeUndefined()
})

test("legacy shell patch remains optional and does not change shell when omitted", () => {
  const updated = JSON.parse(applyConfigPatch('{"shell":"fish"}', decode({
    providerDefaults: { nvidia: { defaultModel: "model-x" } },
  })))
  expect(updated.shell).toBe("fish")
})
