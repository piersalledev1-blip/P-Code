import { AsyncEntry } from "@napi-rs/keyring"
import { mkdir, readFile, rename, writeFile } from "node:fs/promises"
import { join } from "node:path"
import { homedir } from "node:os"

export interface KeyMetadata { id: string; provider: string; label: string; createdAt: number }
const SERVICE = "Piersalle Code API keys"
const DIR = join(process.env.XDG_CONFIG_HOME || join(homedir(), ".config"), "piersalle-code")
const FILE = join(DIR, "key-metadata.json")
const MAX = 5
function entry(id: string) {
  const options = process.platform === "linux" ? { linux: { store: "secret-service" as const } } : undefined
  return new AsyncEntry(SERVICE, id, options)
}
function providerID(value: string) {
  const result = value.trim().toLowerCase()
  if (!/^[a-z0-9][a-z0-9._-]{0,63}$/.test(result)) throw new Error("Invalid provider identifier")
  return result
}
function keyLabel(value: string) {
  const result = value.trim()
  if (!result || result.length > 64) throw new Error("Key name must be between 1 and 64 characters")
  return result
}
async function read(): Promise<KeyMetadata[]> {
  try {
    const data: unknown = JSON.parse(await readFile(FILE, "utf8"))
    if (!Array.isArray(data)) throw new Error()
    return data.filter((x): x is KeyMetadata => !!x && typeof x.id === "string" && typeof x.provider === "string" && typeof x.label === "string" && typeof x.createdAt === "number")
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return []
    throw new Error("Unable to read API key metadata")
  }
}
let mutationQueue: Promise<unknown> = Promise.resolve()
function serialize<T>(task: () => Promise<T>): Promise<T> {
  const result = mutationQueue.then(task, task)
  mutationQueue = result.then(() => undefined, () => undefined)
  return result
}
async function write(items: KeyMetadata[]) {
  await mkdir(DIR, { recursive: true, mode: 0o700 })
  const temp = join(DIR, `.key-metadata-${crypto.randomUUID()}.tmp`)
  await writeFile(temp, JSON.stringify(items, null, 2), { mode: 0o600, flag: "wx" })
  await rename(temp, FILE)
}
export const KeyStore = {
  list: read,
  add(input: { provider: string; label: string; key: string }) {
    return serialize(async () => {
    const provider = providerID(input.provider), label = keyLabel(input.label)
    if (!input.key?.trim()) throw new Error("API key cannot be empty")
    const items = await read()
    if (items.filter(x => x.provider === provider).length >= MAX) throw new Error("A provider can have at most five API keys")
    const id = `pkey_${crypto.randomUUID()}`
    await entry(id).setPassword(input.key)
    const item = { id, provider, label, createdAt: Date.now() }
    try { await write([...items, item]) } catch (error) { await entry(id).deletePassword().catch(() => undefined); throw error }
    return item
    })
  },
  rename(id: string, label: string) {
    return serialize(async () => {
    const items = await read(), index = items.findIndex(x => x.id === id)
    if (index < 0) throw new Error("API key not found")
    items[index] = { ...items[index]!, label: keyLabel(label) }
    await write(items)
    })
  },
  remove(id: string) {
    return serialize(async () => {
    const items = await read()
    if (!items.some(x => x.id === id)) throw new Error("API key not found")
    await entry(id).deletePassword()
    await write(items.filter(x => x.id !== id))
    })
  },
  async secrets(provider: string) {
    const items = (await read()).filter(x => x.provider === provider)
    const result: Array<{ id: string; key: string }> = []
    for (const item of items) { const key = await entry(item.id).getPassword(); if (key) result.push({ id: item.id, key }) }
    return result
  },
}
export const keyStoreLimits = { maxPerProvider: MAX }
