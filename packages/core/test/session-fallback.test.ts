import { expect, test } from "bun:test"
import { selectFallbackModel } from "@opencode/core/session/context"
import { Model } from "@opencode/core/model"
import { Provider } from "@opencode/core/provider"

const model = (providerID: string, id: string, capabilities = { input: ["text"], output: ["text"], tools: true }) => ({
  providerID,
  id,
  capabilities,
})

test("NVIDIA falls back to the exact configured OpenRouter model", () => {
  const selected = selectFallbackModel("nvidia", {
    openrouter: "anthropic/claude-haiku",
    google: "gemini-flash",
  }, [
    model("openrouter", "openai/gpt-4o-mini"),
    model("openrouter", "anthropic/claude-haiku"),
    model("google", "gemini-flash"),
  ])
  expect(selected).toEqual(Model.Ref.make({ providerID: Provider.ID.make("openrouter"), id: Model.ID.make("anthropic/claude-haiku") }))
})

test("OpenRouter falls through to the configured Google model when its own default is unavailable", () => {
  const selected = selectFallbackModel("openrouter", {
    google: "gemini-flash",
  }, [model("google", "gemini-flash")])
  expect(selected).toEqual(Model.Ref.make({ providerID: Provider.ID.make("google"), id: Model.ID.make("gemini-flash") }))
})

test("missing or incompatible defaults are skipped without selecting arbitrary catalog models", () => {
  const selected = selectFallbackModel("nvidia", {
    openrouter: "missing-model",
    google: "gemini-flash",
  }, [
    model("openrouter", "another-model"),
    model("google", "gemini-flash", { input: ["image"], output: ["text"], tools: true }),
  ])
  expect(selected).toBeUndefined()
})

test("fallback does not wrap around to an earlier provider", () => {
  expect(selectFallbackModel("google", { nvidia: "model-a" }, [model("nvidia", "model-a")])).toBeUndefined()
})

test("resolution failures advance NVIDIA → OpenRouter → Google in order", async () => {
  const { resolveFallback } = await import("@opencode/core/session/context")
  const { Effect } = await import("effect")
  const attempts: string[] = []
  const result = await Effect.runPromise(resolveFallback(
    "nvidia",
    { openrouter: "router-default", google: "google-default" },
    [model("openrouter", "router-default"), model("google", "google-default")],
    (ref) => {
      attempts.push(`${ref.providerID}/${ref.id}`)
      return ref.providerID === "google" ? Effect.succeed("google-resolved") : Effect.fail(new Error("provider model rejected"))
    },
  ))
  expect(attempts).toEqual(["openrouter/router-default", "google/google-default"])
  expect(result?.value).toBe("google-resolved")
})

test("a successful OpenRouter fallback stops before Google", async () => {
  const { resolveFallback } = await import("@opencode/core/session/context")
  const { Effect } = await import("effect")
  const attempts: string[] = []
  const result = await Effect.runPromise(resolveFallback(
    "nvidia",
    { openrouter: "router-default", google: "google-default" },
    [model("openrouter", "router-default"), model("google", "google-default")],
    (ref) => {
      attempts.push(ref.providerID)
      return Effect.succeed("router-resolved")
    },
  ))
  expect(attempts).toEqual(["openrouter"])
  expect(result?.value).toBe("router-resolved")
})

test("a Google failure ends the chain without wrapping back to NVIDIA", async () => {
  const { resolveFallback } = await import("@opencode/core/session/context")
  const { Effect } = await import("effect")
  const attempts: string[] = []
  const result = await Effect.runPromise(resolveFallback(
    "openrouter",
    { google: "google-default", nvidia: "nvidia-default" },
    [model("google", "google-default"), model("nvidia", "nvidia-default")],
    (ref) => {
      attempts.push(ref.providerID)
      return Effect.fail(new Error("unavailable"))
    },
  ))
  expect(attempts).toEqual(["google"])
  expect(result).toBeUndefined()
})
