import { describe, expect, test } from "bun:test"
import { Schema } from "effect"
import { LayaTool } from "@opencode/core/tool/plugin/laya"

describe("Laya verification evidence", () => {
  test("requires a real command and exit code 0 before passing", () => {
    expect(LayaTool.verificationIssue({ name: "Core tests", status: "passed", command: "bun test", exitCode: 0 })).toBeUndefined()
    expect(LayaTool.verificationIssue({ name: "Core tests", status: "passed", exitCode: 0 })).toContain("executed command")
    expect(LayaTool.verificationIssue({ name: "Core tests", status: "passed", command: "bun test", exitCode: 1 })).toContain("exit code 0")
  })

  test("requires command and failure evidence for failed checks", () => {
    expect(LayaTool.verificationIssue({ name: "Core tests", status: "failed", command: "bun test", exitCode: 1 })).toBeUndefined()
    expect(LayaTool.verificationIssue({ name: "Core tests", status: "failed", command: "bun test", exitCode: null, detail: "Process interrupted" })).toBeUndefined()
    expect(LayaTool.verificationIssue({ name: "Core tests", status: "failed", command: "bun test", exitCode: 0 })).toContain("non-zero or null")
    expect(LayaTool.verificationIssue({ name: "Core tests", status: "failed" })).toContain("must include its command")
  })

  test("allows queued and running checks before a command settles", () => {
    expect(LayaTool.verificationIssue({ name: "Core tests", status: "queued" })).toBeUndefined()
    expect(LayaTool.verificationIssue({ name: "Core tests", status: "running", command: "bun test" })).toBeUndefined()
  })
})


describe("Laya worker attempt history", () => {
  test("accepts a stable logical worker with multiple distinct attempts", () => {
    const worker = Schema.decodeUnknownSync(LayaTool.Worker)({
      id: "logical-worker-1",
      task: "Implement feature",
      status: "running",
      sessionID: "child-session-2",
      attempt: 2,
      attempts: [
        { sessionID: "child-session-1", status: "failed", startedAt: 100, finishedAt: 150, result: "Build failed" },
        { sessionID: "child-session-2", status: "running", startedAt: 200 },
      ],
    })
    expect(worker.id).toBe("logical-worker-1")
    expect(worker.attempt).toBe(2)
    expect(worker.attempts?.map((item) => item.sessionID)).toEqual(["child-session-1", "child-session-2"])
    expect(worker.attempts?.[0].status).toBe("failed")
  })
})
