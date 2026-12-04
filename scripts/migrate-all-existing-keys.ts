import { Database } from "bun:sqlite"
import { createHash } from "node:crypto"
import { KeyStore } from "../packages/core/src/piersalle/key-store"

const root = "/home/airgyl/.local/share/opencode"
const databases = ["opencode.db", "opencode-local.db"]
const supported = new Set(["google", "nvidia", "iteracompute", "openrouter"])
const hash = (value: string) => createHash("sha256").update(value).digest("hex")
const labels = new Map<string, Set<string>>()
const secrets = new Map<string, string>()

for (const filename of databases) {
  const db = new Database(`${root}/${filename}`, { readonly: true })
  try {
    const rows = db.query("SELECT label, integration_id, value FROM credential").all() as Array<{label:string; integration_id:string; value:string}>
    for (const row of rows) {
      const provider = row.integration_id
      if (!supported.has(provider)) continue
      let parsed: any
      try { parsed = JSON.parse(row.value) } catch { continue }
      if (parsed?.type !== "key" || typeof parsed.key !== "string" || !parsed.key.trim()) continue
      const fingerprint = hash(parsed.key)
      const identity = `${provider}:${fingerprint}`
      if (!labels.has(identity)) labels.set(identity, new Set())
      labels.get(identity)!.add(row.label.trim())
      secrets.set(identity, parsed.key)
    }
  } finally {
    db.close()
  }
}

const current = await KeyStore.list()
const result: Array<{provider:string; label:string; status:string}> = []
for (const [identity, names] of labels) {
  const [provider, fingerprint] = identity.split(":")
  const label = [...names].sort((a,b) => a.localeCompare(b)).join(" / ").slice(0, 64)
  const key = secrets.get(identity)!
  const stored = await KeyStore.secrets(provider!)
  const match = stored.find(item => hash(item.key) === fingerprint)
  if (match) {
    const metadata = current.find(item => item.id === match.id)
    if (metadata?.label !== label) await KeyStore.rename(match.id, label)
    result.push({ provider: provider!, label, status: "matched existing key; identity label preserved" })
    continue
  }
  const item = await KeyStore.add({ provider: provider!, label, key })
  const verified = await KeyStore.secrets(provider!)
  if (!verified.some(entry => entry.id === item.id && hash(entry.key) === fingerprint)) {
    throw new Error(`Verification failed for ${provider} / ${label}`)
  }
  result.push({ provider: provider!, label, status: "imported and verified" })
}

const finalMetadata = await KeyStore.list()
const verification = await Promise.all([...supported].map(async provider => ({
  provider,
  count: (await KeyStore.secrets(provider)).length,
  labels: finalMetadata.filter(item => item.provider === provider).map(item => item.label),
})))
console.log(JSON.stringify({ importedIdentities: result.length, providers: verification }, null, 2))
