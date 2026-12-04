export const popularProviders = ["opencode", "nvidia", "openrouter", "google", "iteracompute", "ollama"]

export const PIERSALLE_PROVIDER_IDS = new Set(popularProviders)

export function isPiersalleProvider(id: string) {
  return PIERSALLE_PROVIDER_IDS.has(id)
}
