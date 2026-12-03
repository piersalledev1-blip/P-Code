import { KeyStore } from "@opencode/core/piersalle/key-store"
import { Effect } from "effect"
import { HttpApiBuilder, HttpApiSchema } from "effect/http-api"
import { InvalidRequestError } from "@opencode/protocol/errors"
import { Api } from "../api"
function safeKeyError(error: unknown, fallback: string) {
  const message = error instanceof Error ? error.message : ""
  const allowed = ["Invalid provider identifier", "Key name must be between 1 and 64 characters", "API key cannot be empty", "A provider can have at most five API keys", "API key not found"]
  return new InvalidRequestError({ message: allowed.includes(message) ? message : fallback })
}
export const PiersalleKeyHandler = HttpApiBuilder.group(Api, "server.piersalle-key", (handlers) =>
  Effect.succeed(handlers
    .handle("piersalle.key.list", () => Effect.tryPromise({ try: () => KeyStore.list(), catch: () => new Error("Unable to list API keys") }).pipe(Effect.orDie, Effect.map(data => ({ data }))))
    .handle("piersalle.key.add", (ctx) => Effect.tryPromise({ try: () => KeyStore.add(ctx.payload), catch: error => safeKeyError(error, "Secure credential storage is unavailable") }).pipe( Effect.map(data => ({ data }))))
    .handle("piersalle.key.rename", (ctx) => Effect.tryPromise({ try: () => KeyStore.rename(ctx.params.keyID, ctx.payload.label), catch: error => safeKeyError(error, "Unable to rename API key") }).pipe( Effect.as(HttpApiSchema.NoContent.make())))
    .handle("piersalle.key.remove", (ctx) => Effect.tryPromise({ try: () => KeyStore.remove(ctx.params.keyID), catch: error => safeKeyError(error, "Unable to delete API key") }).pipe( Effect.as(HttpApiSchema.NoContent.make()))),
  ),
)
