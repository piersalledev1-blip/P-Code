import { Schema } from "effect"
import { HttpApiEndpoint, HttpApiGroup, HttpApiSchema, OpenApi } from "effect/http-api"
import { InvalidRequestError } from "../errors.js"
const Metadata = Schema.Struct({ id: Schema.String, provider: Schema.String, label: Schema.String, createdAt: Schema.Number })
export const PiersalleKeyGroup = HttpApiGroup.make("server.piersalle-key")
  .add(HttpApiEndpoint.get("piersalle.key.list", "/api/piersalle/keys", { success: Schema.Struct({ data: Schema.Array(Metadata) }) }).annotateMerge(OpenApi.annotations({ identifier: "piersalle.key.list", summary: "List Piersalle API keys", description: "List API key metadata without returning secret values." })))
  .add(HttpApiEndpoint.post("piersalle.key.add", "/api/piersalle/keys", { payload: Schema.Struct({ provider: Schema.String, label: Schema.String, key: Schema.String }), success: Schema.Struct({ data: Metadata }), error: InvalidRequestError }).annotateMerge(OpenApi.annotations({ identifier: "piersalle.key.add", summary: "Add Piersalle API key", description: "Securely store a provider API key and return metadata only." })))
  .add(HttpApiEndpoint.patch("piersalle.key.rename", "/api/piersalle/keys/:keyID", { params: { keyID: Schema.String }, payload: Schema.Struct({ label: Schema.String }), success: HttpApiSchema.NoContent, error: InvalidRequestError }).annotateMerge(OpenApi.annotations({ identifier: "piersalle.key.rename", summary: "Rename Piersalle API key", description: "Change the display name of a stored API key." })))
  .add(HttpApiEndpoint.delete("piersalle.key.remove", "/api/piersalle/keys/:keyID", { params: { keyID: Schema.String }, success: HttpApiSchema.NoContent, error: InvalidRequestError }).annotateMerge(OpenApi.annotations({ identifier: "piersalle.key.remove", summary: "Delete Piersalle API key", description: "Delete an API key from OS secure storage and remove its metadata." })))
  .annotateMerge(OpenApi.annotations({ title: "Piersalle API keys" }))
