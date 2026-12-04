import type { IntegrationInfo } from "@opencode/client/promise"

/**
 * Hosted providers are selectable only when the integration reports an actual
 * credential or detected environment credential. A model catalog entry alone
 * is not proof that the user can authenticate.
 */
export function hasProviderCredentials(input: {
  providerID: string
  integrationID?: string
  integrations: readonly IntegrationInfo[]
}) {
  if (input.providerID === "ollama") return true
  const integrationID = input.integrationID ?? input.providerID
  const integration = input.integrations.find((item) => item.id === integrationID)

  return integration?.connections.some((item) => item.type === "credential" || item.type === "env") ?? false
}
