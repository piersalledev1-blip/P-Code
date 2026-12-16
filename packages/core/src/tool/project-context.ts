import { constants } from "node:fs"
import { lstat, open } from "node:fs/promises"
import { dirname, resolve } from "node:path"

/**
 * Read Laya's project context without following a symlink at either the
 * project-context directory or the context file. The no-follow open closes the
 * lstat/readFile race on the final path component.
 */
export async function readProjectContextFile(directory: string, file: string): Promise<string | undefined> {
  const expectedDirectory = resolve(directory)
  const expectedFile = resolve(file)
  if (dirname(expectedFile) !== expectedDirectory) return undefined

  try {
    const directoryStat = await lstat(expectedDirectory)
    if (!directoryStat.isDirectory() || directoryStat.isSymbolicLink()) return undefined

    const fileStat = await lstat(expectedFile)
    if (!fileStat.isFile() || fileStat.isSymbolicLink()) return undefined

    const noFollow = constants.O_NOFOLLOW ?? 0
    const handle = await open(expectedFile, constants.O_RDONLY | noFollow)
    try {
      const opened = await handle.stat()
      if (!opened.isFile()) return undefined
      return await handle.readFile({ encoding: "utf8" })
    } finally {
      await handle.close()
    }
  } catch {
    // Missing, inaccessible, or replaced context files are treated as absent.
    return undefined
  }
}
