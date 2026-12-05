import { AsyncEntry } from "@napi-rs/keyring"
import { mkdir, open, readFile, rename, unlink, writeFile } from "node:fs/promises"
import { join } from "node:path"
import { homedir } from "node:os"

export interface KeyMetadata { id: string; provider: string; label: string; createdAt: number }
export interface CredentialStore {
  setPassword(id: string, key: string): Promise<void>
  getPassword(id: string): Promise<string | null>
  deletePassword(id: string): Promise<void>
}
const SERVICE = "Piersalle Code API keys"
const MAX = 5
function systemCredentials(): CredentialStore {
  return {
    async setPassword(id, key) { const options = process.platform === "linux" ? { linux: { store: "secret-service" as const } } : undefined; await new AsyncEntry(SERVICE, id, options).setPassword(key) },
    async getPassword(id) { const options = process.platform === "linux" ? { linux: { store: "secret-service" as const } } : undefined; return new AsyncEntry(SERVICE, id, options).getPassword() },
    async deletePassword(id) { const options = process.platform === "linux" ? { linux: { store: "secret-service" as const } } : undefined; await new AsyncEntry(SERVICE, id, options).deletePassword() },
  }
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

export function createKeyStore(options: { directory: string; credentials: CredentialStore; maxPerProvider?: number }) {
  const file = join(options.directory, "key-metadata.json")
  const max = options.maxPerProvider ?? MAX
  async function read(): Promise<KeyMetadata[]> {
    try {
      const data: unknown = JSON.parse(await readFile(file, "utf8"))
      if (!Array.isArray(data)) throw new Error()
      // ids are keyring account names, so only accept the ids this store generates.
      return data.filter(
        (x): x is KeyMetadata =>
          !!x &&
          typeof x.id === "string" &&
          /^pkey_[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(x.id) &&
          typeof x.provider === "string" &&
          typeof x.label === "string" &&
          typeof x.createdAt === "number",
      )
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") return []
      throw new Error("Unable to read API key metadata")
    }
  }
  async function write(items: KeyMetadata[]) {
    await mkdir(options.directory, { recursive: true, mode: 0o700 })
    const temp = join(options.directory, `.key-metadata-${crypto.randomUUID()}.tmp`)
    await writeFile(temp, JSON.stringify(items, null, 2), { mode: 0o600, flag: "wx" })
    await rename(temp, file)
  }
  let mutationQueue: Promise<unknown> = Promise.resolve()
  function serialize<T>(task: () => Promise<T>): Promise<T> {
    const result = mutationQueue.then(task, task)
    mutationQueue = result.then(() => undefined, () => undefined)
    return result
  }
  // The app, the web UI and scripts are separate processes. A best-effort lock file
  // keeps their read-modify-write cycles from losing each other's entries.
  async function withLock<T>(task: () => Promise<T>): Promise<T> {
    const lock = join(options.directory, "key-metadata.lock")
    const deadline = Date.now() + 5_000
    for (;;) {
      try {
        const handle = await open(lock, "wx", 0o600)
        try {
          return await task()
        } finally {
          await handle.close()
          await unlink(lock).catch(() => undefined)
        }
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error
        if (Date.now() > deadline) throw new Error("Timed out waiting for the API key store lock")
        await new Promise((resolve) => setTimeout(resolve, 25))
      }
    }
  }
  return {
    list: read,
    add(input: { provider: string; label: string; key: string }) {
      return serialize(() => withLock(async () => {
        const provider = providerID(input.provider), label = keyLabel(input.label)
        if (!input.key?.trim()) throw new Error("API key cannot be empty")
        const items = await read()
        if (items.filter(x => x.provider === provider).length >= max) throw new Error(`A provider can have at most ${max} API keys`)
        const id = `pkey_${crypto.randomUUID()}`
        await options.credentials.setPassword(id, input.key)
        const item = { id, provider, label, createdAt: Date.now() }
        try { await write([...items, item]) } catch (error) { await options.credentials.deletePassword(id).catch(() => undefined); throw error }
        return item
      }))
    },
    rename(id: string, label: string) {
      return serialize(() => withLock(async () => {
        const items = await read(), index = items.findIndex(x => x.id === id)
        if (index < 0) throw new Error("API key not found")
        items[index] = { ...items[index]!, label: keyLabel(label) }
        await write(items)
      }))
    },
    remove(id: string) {
      return serialize(() => withLock(async () => {
        const items = await read()
        if (!items.some(x => x.id === id)) throw new Error("API key not found")
        await write(items.filter(x => x.id !== id))
        // Remove the secret only after metadata no longer references it; if keyring
        // deletion fails the entry stays invisible instead of leaving a dangling id.
        await options.credentials.deletePassword(id).catch(() => undefined)
      }))
    },
    async secrets(provider: string) {
      const items = (await read()).filter(x => x.provider === provider)
      const keys = await Promise.all(items.map((item) => options.credentials.getPassword(item.id)))
      return items.flatMap((item, index) => {
        const key = keys[index]
        return key ? [{ id: item.id, key }] : []
      })
    },
  }
}
const defaultDirectory = process.env.XDG_CONFIG_HOME || join(homedir(), ".config")
export const KeyStore = createKeyStore({ directory: join(defaultDirectory, "piersalle-code"), credentials: systemCredentials() })
export const keyStoreLimits = { maxPerProvider: MAX }
