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


describe("Laya completion gate", () => {
  test("rejects completion when a worker is incomplete", () => {
    expect(
      LayaTool.completionIssue({
        phase: "completed",
        objective: "Build a website",
        currentStep: "done",
        workers: [{ id: "worker-1", task: "Build", status: "running" }],
        verification: [],
        nextAction: "",
        updatedAt: 1,
      }),
    ).toContain("workers are not completed")
  })

  test("rejects build completion without visible Chrome and responsive evidence", () => {
    expect(
      LayaTool.completionIssue({
        phase: "completed",
        objective: "Build a responsive website",
        currentStep: "done",
        workers: [{ id: "worker-1", task: "Build", status: "completed" }],
        verification: [{ name: "HTML validation", status: "passed", command: "python3 validation", exitCode: 0 }],
        nextAction: "",
        updatedAt: 1,
      }),
    ).toContain("visible Chrome visual smoke-test evidence")
  })

  test("accepts build completion only with visual Chrome and viewport evidence", () => {
    expect(
      LayaTool.completionIssue({
        phase: "completed",
        objective: "Build a responsive website",
        currentStep: "verified",
        workers: [{ id: "worker-1", task: "Build", status: "completed" }],
        verification: [
          { name: "Chrome visual smoke test", status: "passed", command: "visible Chrome smoke test", exitCode: 0 },
          {
            name: "Responsive visual review",
            status: "passed",
            command: "visible Chrome responsive review",
            exitCode: 0,
            detail: "1440x900, 1024x768, 768x1024, 390x844, 360x800",
          },
        ],
        nextAction: "",
        updatedAt: 1,
      }),
    ).toBeUndefined()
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
