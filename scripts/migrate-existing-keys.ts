import { readFile } from "node:fs/promises"
import { KeyStore } from "../packages/core/src/piersalle/key-store"

const source = "/home/airgyl/.local/share/opencode/auth.json"
const auth = JSON.parse(await readFile(source, "utf8"))
const existing = await KeyStore.list()
const labels: Record<string, string> = {
  google: "Google — imported from existing settings",
  nvidia: "NVIDIA — imported from existing settings",
  iteracompute: "IteraCompute — imported from existing settings",
}
const results: Array<{ provider: string; status: string }> = []
for (const [provider, value] of Object.entries(auth)) {
  if (!value || typeof value !== "object" || (value as any).type !== "api" || typeof (value as any).key !== "string" || !(value as any).key.trim()) continue
  const current = existing.find((item) => item.provider === provider)
  if (current) {
    const stored = await KeyStore.secrets(provider)
    results.push({ provider, status: stored.some((item) => item.id === current.id) ? "already verified" : "metadata exists; secret missing" })
    continue
  }
  const item = await KeyStore.add({ provider, label: labels[provider] ?? `${provider} — imported from existing settings`, key: (value as any).key })
  const stored = await KeyStore.secrets(provider)
  if (!stored.some((entry) => entry.id === item.id)) throw new Error(`Verification failed for ${provider}`)
  results.push({ provider, status: "imported and verified" })
}
console.log(JSON.stringify({ results, sourcePreserved: true }, null, 2))
