import { Effect } from "effect"
import { HttpClientRequest, HttpClientResponse } from "effect/http"
import type { HttpMiddleware } from "@opencode/ai/route"
import { KeyStore } from "./key-store"

const cursors = new Map<string, number>()
const cooldowns = new Map<string, number>()
const aliases: Record<string, string[]> = {
  google: ["generativelanguage.googleapis.com", "aiplatform.googleapis.com"], gemini: ["generativelanguage.googleapis.com", "aiplatform.googleapis.com"],
  openai: ["api.openai.com"], anthropic: ["api.anthropic.com"], deepseek: ["api.deepseek.com"], groq: ["api.groq.com"],
  openrouter: ["openrouter.ai"], xai: ["api.x.ai"], mistral: ["api.mistral.ai"], togetherai: ["api.together.xyz"],
  together: ["api.together.xyz"], fireworks: ["api.fireworks.ai"], cerebras: ["api.cerebras.ai"], deepinfra: ["api.deepinfra.com"], zai: ["api.z.ai"],
}
function providerFor(url: string, providers: string[]) {
  let host = ""
  try { host = new URL(url).hostname.toLowerCase() } catch { return }
  for (const [provider, hosts] of Object.entries(aliases)) if (hosts.includes(host) && providers.includes(provider)) return provider
  return providers.find(provider => host.includes(provider))
}
function withKey(provider: string, request: HttpClientRequest.HttpClientRequest, key: string) {
  if (provider === "google" || provider === "gemini") return HttpClientRequest.setHeader(request, "x-goog-api-key", key)
  if (provider === "anthropic") return HttpClientRequest.setHeader(request, "x-api-key", key)
  if (provider === "azure") return HttpClientRequest.setHeader(request, "api-key", key)
  return HttpClientRequest.setHeader(request, "Authorization", `Bearer ${key}`)
}
function cooldown(response: HttpClientResponse.HttpClientResponse) {
  const retry = response.headers["retry-after"]
  const seconds = Number(retry), date = retry ? Date.parse(retry) : Number.NaN
  return Number.isFinite(seconds) && retry?.trim() !== "" ? Date.now() + Math.max(1000, seconds * 1000)
    : Number.isFinite(date) ? Math.max(Date.now() + 1000, date) : Date.now() + 60_000
}

// Authentication and rate-limit failures can be specific to one credential. Do not
// rotate keys for request validation errors or provider-wide server failures.
function shouldRotate(response: HttpClientResponse.HttpClientResponse) {
  return response.status === 401 || response.status === 403 || response.status === 429
}
function keyCooldown(response: HttpClientResponse.HttpClientResponse) {
  return response.status === 429 ? cooldown(response) : Date.now() + 5 * 60_000
}
export function createKeyPoolMiddleware(store: Pick<typeof KeyStore, "list" | "secrets">): HttpMiddleware {
  return (request, handler) => Effect.gen(function* () {
  const metadata = yield* Effect.tryPromise({ try: () => store.list(), catch: () => new Error("Secure API key metadata is unavailable") })
  const provider = providerFor(request.url, [...new Set(metadata.map(item => item.provider))])
  if (!provider) return yield* handler(request)
  const entries = yield* Effect.tryPromise({ try: () => store.secrets(provider), catch: () => new Error("OS secure credential store is unavailable") })
  if (!entries.length) return yield* handler(request)
  const now = Date.now(), start = (cursors.get(provider) ?? 0) % entries.length
  const ordered = entries.map((entry, offset) => ({ entry, index: (start + offset) % entries.length }))
    .sort((a, b) => Number((cooldowns.get(`${provider}:${b.entry.id}`) ?? 0) <= now) - Number((cooldowns.get(`${provider}:${a.entry.id}`) ?? 0) <= now))
  let response: HttpClientResponse.HttpClientResponse | undefined
  for (const candidate of ordered) {
    cursors.set(provider, (candidate.index + 1) % entries.length)
    response = yield* handler(withKey(provider, request, candidate.entry.key))
    if (!shouldRotate(response)) return response
    cooldowns.set(`${provider}:${candidate.entry.id}`, keyCooldown(response))
  }
  return response!
  })
}
export const keyPoolMiddleware: HttpMiddleware = createKeyPoolMiddleware(KeyStore)
export function resetKeyPoolForTests() { cursors.clear(); cooldowns.clear() }
