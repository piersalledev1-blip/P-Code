import { expect, test, beforeEach } from "bun:test"
import { Effect } from "effect"
import { HttpClientRequest, HttpClientResponse } from "effect/http"
import { createKeyPoolMiddleware, resetKeyPoolForTests } from "../src/piersalle/key-pool"

const entries = [
  { id: "key-one", key: "FAKE_SECRET_ONE" },
  { id: "key-two", key: "FAKE_SECRET_TWO" },
]
const store = {
  list: async () => entries.map((item) => ({ id: item.id, provider: "openrouter", label: item.id, createdAt: 1 })),
  secrets: async () => entries,
}
const request = () => HttpClientRequest.get("https://openrouter.ai/api/v1/chat/completions", { headers: { Authorization: "Bearer OLD_HEADER" } })
const response = (req: HttpClientRequest.HttpClientRequest, status: number, headers?: Record<string, string>) =>
  HttpClientResponse.fromWeb(req, new Response(null, { status, headers }))

beforeEach(() => resetKeyPoolForTests())

test("replaces the existing authorization header with the selected key", async () => {
  const middleware = createKeyPoolMiddleware(store)
  const seen: string[] = []
  await Effect.runPromise(middleware(request(), (req) => {
    seen.push(req.headers.authorization ?? "")
    return Effect.succeed(response(req, 200))
  }))
  expect(seen).toEqual(["Bearer FAKE_SECRET_ONE"])
})

test.each([401, 403, 429])("rotates to the next credential after HTTP %i", async (status) => {
  const middleware = createKeyPoolMiddleware(store)
  const seen: string[] = []
  const result = await Effect.runPromise(middleware(request(), (req) => {
    seen.push(req.headers.authorization ?? "")
    return Effect.succeed(response(req, seen.length === 1 ? status : 200))
  }))
  expect(seen).toEqual(["Bearer FAKE_SECRET_ONE", "Bearer FAKE_SECRET_TWO"])
  expect(result.status).toBe(200)
})

test("does not rotate credentials for a non-credential client error", async () => {
  const middleware = createKeyPoolMiddleware(store)
  const seen: string[] = []
  const result = await Effect.runPromise(middleware(request(), (req) => {
    seen.push(req.headers.authorization ?? "")
    return Effect.succeed(response(req, 400))
  }))
  expect(seen).toEqual(["Bearer FAKE_SECRET_ONE"])
  expect(result.status).toBe(400)
})

test("returns the final response when every credential is exhausted", async () => {
  const middleware = createKeyPoolMiddleware(store)
  const seen: string[] = []
  const result = await Effect.runPromise(middleware(request(), (req) => {
    seen.push(req.headers.authorization ?? "")
    return Effect.succeed(response(req, 429))
  }))
  expect(seen).toHaveLength(2)
  expect(result.status).toBe(429)
})

test("keeps a rate-limited credential cooled down for the next request", async () => {
  const middleware = createKeyPoolMiddleware(store)
  const first: string[] = []
  await Effect.runPromise(middleware(request(), (req) => {
    first.push(req.headers.authorization ?? "")
    return Effect.succeed(response(req, first.length === 1 ? 429 : 200, first.length === 1 ? { "retry-after": "120" } : undefined))
  }))
  const second: string[] = []
  await Effect.runPromise(middleware(request(), (req) => {
    second.push(req.headers.authorization ?? "")
    return Effect.succeed(response(req, 200))
  }))
  expect(second[0]).toBe("Bearer FAKE_SECRET_TWO")
})

test("does not attach a key to a host that only contains the provider id", async () => {
  const middleware = createKeyPoolMiddleware(store)
  const seen: string[] = []
  await Effect.runPromise(
    middleware(
      HttpClientRequest.get("https://openai.attacker.example/v1/chat/completions", { headers: { Authorization: "Bearer CALLER" } }),
      (req) => {
        seen.push(req.headers.authorization ?? "")
        return Effect.succeed(response(req, 200))
      },
    ),
  )
  expect(seen).toEqual(["Bearer CALLER"])
})

test("does not attach a key to a cleartext non-local provider URL", async () => {
  const middleware = createKeyPoolMiddleware(store)
  const seen: string[] = []
  await Effect.runPromise(
    middleware(HttpClientRequest.get("http://openrouter.ai/api/v1/chat/completions"), (req) => {
      seen.push(req.headers.authorization ?? "")
      return Effect.succeed(response(req, 200))
    }),
  )
  expect(seen).toEqual([""])
})
