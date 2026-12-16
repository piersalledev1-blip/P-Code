import { Effect } from "effect"
import { HttpClientRequest, HttpClientResponse, FetchHttpClient } from "effect/http"
import type { HttpMiddleware } from "@opencode/ai/route"
import { KeyStore } from "./key-store"

const cursors = new Map<string, number>()
const cooldowns = new Map<string, number>()
const CACHE_TTL_MS = 30_000
const MAX_COOLDOWN_MS = 15 * 60_000

// Only these exact hosts may receive a pooled key. Provider ids are never matched
// as substrings: a base URL such as https://openai.attacker.example must not receive
// the OpenAI key.
const aliases: Record<string, string[]> = {
  google: ["generativelanguage.googleapis.com", "aiplatform.googleapis.com"],
  nvidia: ["integrate.api.nvidia.com"],
  gemini: ["generativelanguage.googleapis.com", "aiplatform.googleapis.com"],
  openai: ["api.openai.com"],
  anthropic: ["api.anthropic.com"],
  deepseek: ["api.deepseek.com"],
  groq: ["api.groq.com"],
  openrouter: ["openrouter.ai"],
  xai: ["api.x.ai"],
  mistral: ["api.mistral.ai"],
  togetherai: ["api.together.xyz"],
  together: ["api.together.xyz"],
  fireworks: ["api.fireworks.ai"],
  cerebras: ["api.cerebras.ai"],
  deepinfra: ["api.deepinfra.com"],
  zai: ["api.z.ai"],
}
// Providers whose API host is a wildcard service domain.
const wildcardAliases: Record<string, string[]> = {
  azure: ["openai.azure.com"],
}
const LOOPBACK_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]", "::1"])

function isLoopback(host: string) {
  return LOOPBACK_HOSTS.has(host) || host.endsWith(".localhost")
}

function providerFor(url: string, providers: string[]) {
  let parsed: URL
  try {
    parsed = new URL(url)
  } catch {
    return
  }
  // Never send a pooled key over cleartext HTTP, except to a local provider.
  if (parsed.protocol !== "https:" && !(parsed.protocol === "http:" && isLoopback(parsed.hostname))) return
  const host = parsed.hostname.toLowerCase()
  for (const [provider, hosts] of Object.entries(aliases)) {
    if (providers.includes(provider) && hosts.includes(host)) return provider
  }
  for (const [provider, suffixes] of Object.entries(wildcardAliases)) {
    if (providers.includes(provider) && suffixes.some((suffix) => host.endsWith(`.${suffix}`))) return provider
  }
  return
}
function withKey(provider: string, request: HttpClientRequest.HttpClientRequest, key: string) {
  if (provider === "google" || provider === "gemini") return HttpClientRequest.setHeader(request, "x-goog-api-key", key)
  if (provider === "anthropic") return HttpClientRequest.setHeader(request, "x-api-key", key)
  if (provider === "azure") return HttpClientRequest.setHeader(request, "api-key", key)
  return HttpClientRequest.setHeader(request, "Authorization", `Bearer ${key}`)
}
function cooldown(response: HttpClientResponse.HttpClientResponse) {
  const retry = response.headers["retry-after"]
  const seconds = Number(retry)
  const date = retry ? Date.parse(retry) : Number.NaN
  const until = Number.isFinite(seconds) && retry?.trim() !== ""
    ? Date.now() + Math.max(1000, seconds * 1000)
    : Number.isFinite(date)
      ? Math.max(Date.now() + 1000, date)
      : Date.now() + 60_000
  // A hostile or broken retry-after must not disable a key forever.
  return Math.min(until, Date.now() + MAX_COOLDOWN_MS)
}

// A rate limit can be specific to one credential. Invalid credentials (401/403),
// request validation errors, and provider-wide server failures must not burn the pool.
function shouldRotate(response: HttpClientResponse.HttpClientResponse) {
  return response.status === 429
}
function keyCooldown(response: HttpClientResponse.HttpClientResponse) {
  return response.status === 429 ? cooldown(response) : Date.now() + 5 * 60_000
}
function prune(provider: string, entries: ReadonlyArray<{ id: string }>) {
  const live = new Set(entries.map((entry) => entry.id))
  for (const key of cooldowns.keys()) {
    if (key.startsWith(`${provider}:`) && !live.has(key.slice(provider.length + 1))) cooldowns.delete(key)
  }
}
type Cache = Map<string, { at: number; entries: Array<{ id: string; key: string }> }>
// Decrypted keys are cached briefly: reading the OS keyring on every model request
// added a keyring round-trip per stored key to the critical path.
const caches = new Map<object, Cache>()
export function createKeyPoolMiddleware(store: Pick<typeof KeyStore, "list" | "secrets">): HttpMiddleware {
  const cache: Cache = caches.get(store) ?? new Map()
  caches.set(store, cache)
  const secretsFor = async (provider: string) => {
    const cached = cache.get(provider)
    if (cached && Date.now() - cached.at < CACHE_TTL_MS) return cached.entries
    const entries = await store.secrets(provider)
    cache.set(provider, { at: Date.now(), entries })
    return entries
  }
  return (request, handler) => Effect.gen(function* () {
    const metadata = yield* Effect.tryPromise({ try: () => store.list(), catch: () => new Error("Secure API key metadata is unavailable") })
    const provider = providerFor(request.url, [...new Set(metadata.map(item => item.provider))])
    if (!provider) return yield* handler(request)
    const entries = yield* Effect.tryPromise({ try: () => secretsFor(provider), catch: () => new Error("OS secure credential store is unavailable") })
    if (!entries.length) return yield* handler(request)
    prune(provider, entries)
    const now = Date.now()
    const start = (cursors.get(provider) ?? 0) % entries.length
    const ordered = entries
      .map((entry, offset) => ({ entry, index: (start + offset) % entries.length }))
      .filter(({ entry }) => (cooldowns.get(`${provider}:${entry.id}`) ?? 0) <= now)
    if (!ordered.length) {
      const retryAt = Math.min(...entries.map((entry) => cooldowns.get(`${provider}:${entry.id}`) ?? now))
      const retryAfter = Math.max(1, Math.ceil((retryAt - now) / 1000))
      return HttpClientResponse.fromWeb(request, new Response(null, { status: 429, headers: { "retry-after": String(retryAfter) } }))
    }
    let response: HttpClientResponse.HttpClientResponse | undefined
    for (const candidate of ordered) {
      cursors.set(provider, (candidate.index + 1) % entries.length)
      // Follow no redirects: a provider that redirects elsewhere must not receive the key.
      response = yield* handler(withKey(provider, request, candidate.entry.key)).pipe(
        Effect.provideService(FetchHttpClient.RequestInit, { redirect: "error" } as RequestInit),
      )
      if (!shouldRotate(response)) return response
      cooldowns.set(`${provider}:${candidate.entry.id}`, keyCooldown(response))
    }
    return response!
  })
}
export const keyPoolMiddleware: HttpMiddleware = createKeyPoolMiddleware(KeyStore)
export function resetKeyPoolForTests() {
  cursors.clear()
  cooldowns.clear()
  for (const cache of caches.values()) cache.clear()
  caches.clear()
}
