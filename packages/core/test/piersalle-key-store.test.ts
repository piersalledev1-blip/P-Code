import { expect, test } from "bun:test"
import { mkdtemp, readFile, rm, stat } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { createKeyStore } from "../src/piersalle/key-store"

async function fixture() {
  const directory = await mkdtemp(join(tmpdir(), "piersalle-key-store-"))
  const vault = new Map<string, string>()
  const store = createKeyStore({
    directory,
    credentials: {
      async setPassword(id, key) { vault.set(id, key) },
      async getPassword(id) { return vault.get(id) ?? null },
      async deletePassword(id) { vault.delete(id) },
    },
  })
  return { directory, vault, store, cleanup: () => rm(directory, { recursive: true, force: true }) }
}

test("stores metadata separately from credentials and enforces private file permissions", async () => {
  const f = await fixture()
  try {
    const item = await f.store.add({ provider: "OpenRouter", label: " Primary ", key: "FAKE_PRIVATE_KEY" })
    expect(item.provider).toBe("openrouter")
    expect(item.label).toBe("Primary")
    expect(await f.store.list()).toHaveLength(1)
    expect(await f.store.secrets("openrouter")).toEqual([{ id: item.id, key: "FAKE_PRIVATE_KEY" }])
    const metadata = await readFile(join(f.directory, "key-metadata.json"), "utf8")
    expect(metadata).not.toContain("FAKE_PRIVATE_KEY")
    expect((await stat(join(f.directory, "key-metadata.json"))).mode & 0o777).toBe(0o600)
    expect((await stat(f.directory)).mode & 0o777).toBe(0o700)
  } finally { await f.cleanup() }
})

test("renames and removes credentials from both metadata and secure storage", async () => {
  const f = await fixture()
  try {
    const item = await f.store.add({ provider: "google", label: "old", key: "FAKE_GOOGLE_KEY" })
    await f.store.rename(item.id, "renamed")
    expect((await f.store.list())[0]?.label).toBe("renamed")
    expect(f.vault.has(item.id)).toBe(true)
    await f.store.remove(item.id)
    expect(await f.store.list()).toEqual([])
    expect(f.vault.has(item.id)).toBe(false)
    await expect(f.store.remove(item.id)).rejects.toThrow("API key not found")
  } finally { await f.cleanup() }
})

test("serializes concurrent additions and enforces the five-key provider limit", async () => {
  const f = await fixture()
  try {
    const added = await Promise.all(Array.from({ length: 5 }, (_, index) => f.store.add({ provider: "nvidia", label: `key-${index}`, key: `FAKE_NVIDIA_${index}` })))
    expect(added).toHaveLength(5)
    await expect(f.store.add({ provider: "nvidia", label: "sixth", key: "FAKE_NVIDIA_6" })).rejects.toThrow("at most 5")
    expect(await f.store.list()).toHaveLength(5)
  } finally { await f.cleanup() }
})

test("rejects invalid provider identifiers, empty secrets, and invalid labels", async () => {
  const f = await fixture()
  try {
    await expect(f.store.add({ provider: "../unsafe", label: "key", key: "FAKE_KEY" })).rejects.toThrow("Invalid provider")
    await expect(f.store.add({ provider: "google", label: "key", key: "  " })).rejects.toThrow("cannot be empty")
    await expect(f.store.add({ provider: "google", label: " ", key: "FAKE_KEY" })).rejects.toThrow("Key name")
  } finally { await f.cleanup() }
})
