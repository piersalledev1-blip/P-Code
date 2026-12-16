import { expect, test } from "bun:test"
import { mkdtemp, mkdir, readFile, rm, symlink, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { readProjectContextFile } from "../src/tool/project-context"

async function fixture() {
  const root = await mkdtemp(join(tmpdir(), "piersalle-project-context-"))
  const directory = join(root, ".piersalle")
  const file = join(directory, "PROJECT_CONTEXT.md")
  await mkdir(directory)
  return { root, directory, file, cleanup: () => rm(root, { recursive: true, force: true }) }
}

test("reads a regular project context file", async () => {
  const f = await fixture()
  try {
    await writeFile(f.file, "safe project facts", { mode: 0o600 })
    expect(await readProjectContextFile(f.directory, f.file)).toBe("safe project facts")
  } finally {
    await f.cleanup()
  }
})

test("refuses a context file symlink instead of reading its target", async () => {
  const f = await fixture()
  try {
    const secret = join(f.root, "private.env")
    await writeFile(secret, "SECRET=must-not-enter-model-context")
    await symlink(secret, f.file)
    expect(await readProjectContextFile(f.directory, f.file)).toBeUndefined()
    expect(await readFile(secret, "utf8")).toContain("SECRET=")
  } finally {
    await f.cleanup()
  }
})

test("refuses a symlinked project context directory", async () => {
  const f = await fixture()
  try {
    const real = join(f.root, "real-context")
    await mkdir(real)
    const secret = join(real, "PROJECT_CONTEXT.md")
    await writeFile(secret, "must not be read")
    const linked = join(f.root, "linked-context")
    await symlink(real, linked)
    expect(await readProjectContextFile(linked, join(linked, "PROJECT_CONTEXT.md"))).toBeUndefined()
  } finally {
    await f.cleanup()
  }
})

test("refuses a context path outside its designated directory", async () => {
  const f = await fixture()
  try {
    const outside = join(f.root, "outside.md")
    await writeFile(outside, "outside")
    expect(await readProjectContextFile(f.directory, outside)).toBeUndefined()
  } finally {
    await f.cleanup()
  }
})
