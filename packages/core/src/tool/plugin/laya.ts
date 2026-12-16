export * as LayaTool from "./laya.js"

import { ToolFailure } from "@opencode/ai/effect"
import fs from "node:fs/promises"
import path from "node:path"
import type { Context } from "@opencode/plugin/effect/plugin"
import { Effect, Schema } from "effect"
import { Session } from "../../session.js"
import { evaluateLayaState } from "../../laya/evaluation.js"
import { readProjectContextFile } from "../project-context.js"

export const name = "laya"

export const Worker = Schema.Struct({
  id: Schema.String,
  task: Schema.String,
  status: Schema.Literals(["queued", "running", "completed", "failed", "blocked"]),
  model: Schema.String.pipe(Schema.optional),
  sessionID: Schema.String.pipe(Schema.optional),
  result: Schema.String.pipe(Schema.optional),
  attempt: Schema.Number.pipe(Schema.optional),
  attempts: Schema.Array(Schema.Struct({
    sessionID: Schema.String,
    model: Schema.String.pipe(Schema.optional),
    status: Schema.Literals(["queued", "running", "completed", "failed", "blocked"]),
    startedAt: Schema.Number,
    finishedAt: Schema.Number.pipe(Schema.optional),
    result: Schema.String.pipe(Schema.optional),
  })).pipe(Schema.optional),
})
export type Worker = typeof Worker.Type

export const Verification = Schema.Struct({
  name: Schema.String,
  status: Schema.Literals(["queued", "running", "passed", "failed"]),
  detail: Schema.String.pipe(Schema.optional),
  command: Schema.String.pipe(Schema.optional),
  exitCode: Schema.NullOr(Schema.Number).pipe(Schema.optional),
  outputPath: Schema.String.pipe(Schema.optional),
  checkedAt: Schema.Number.pipe(Schema.optional),
  runID: Schema.String.pipe(Schema.optional),
})
export type Verification = typeof Verification.Type

export const verificationIssue = (check: Verification): string | undefined => {
  if (check.status === "passed" && (!check.command?.trim() || check.exitCode !== 0 || !check.runID || !check.outputPath || check.checkedAt === undefined))
    return `Verification "${check.name}" cannot be marked passed without a shell-run ID, executed command, output path, completion time, and exit code 0.`
  if (check.status === "failed" && (!check.command?.trim() || check.exitCode === undefined || check.exitCode === 0))
    return `Verification "${check.name}" marked failed must include its command and a non-zero or null exit code.`
}

/**
 * A model may queue a verification, but it cannot self-attest a passing result.
 * The shell job runner writes the trusted terminal result directly into session
 * metadata. Subsequent Laya updates may preserve that exact evidence, not forge it.
 */
export const verificationTransitionIssue = (
  current: State | undefined,
  incoming: readonly Verification[],
): string | undefined => {
  for (const check of incoming) {
    if (check.status !== "passed") continue
    const trusted = current?.verification.find((previous) =>
      previous.name === check.name &&
      previous.status === "passed" &&
      !!previous.runID &&
      previous.runID === check.runID &&
      previous.command === check.command &&
      previous.exitCode === 0 &&
      previous.checkedAt !== undefined &&
      previous.checkedAt === check.checkedAt &&
      !!previous.outputPath &&
      previous.outputPath === check.outputPath,
    )
    if (!trusted) return `Verification "${check.name}" cannot be marked passed by the model. Run its command and let the shell runner record the result.`
  }
}

export const completionIssue = (state: State): string | undefined => {
  if (state.phase !== "completed") return undefined

  const incompleteWorkers = state.workers.filter((worker) => worker.status !== "completed")
  if (incompleteWorkers.length > 0)
    return `Cannot mark Laya completed while workers are not completed: ${incompleteWorkers.map((worker) => worker.id).join(", ")}.`

  const incompleteChecks = state.verification.filter((check) => check.status !== "passed")
  if (incompleteChecks.length > 0)
    return `Cannot mark Laya completed while verification is not fully passed: ${incompleteChecks.map((check) => check.name).join(", ")}.`

  const buildLike = /\b(build|website|web app|frontend|ui|interface|responsive)\b/i.test(state.objective)
  if (buildLike) {
    const visual = state.verification.find((check) => /visual.*chrome|chrome.*visual/i.test(check.name))
    const responsive = state.verification.find((check) => /responsive.*visual|visual.*responsive/i.test(check.name))
    if (!visual || visual.status !== "passed")
      return "Cannot mark a build completed without passed visible Chrome visual smoke-test evidence."
    if (!responsive || responsive.status !== "passed")
      return "Cannot mark a build completed without passed visual responsive-review evidence."
    const viewportEvidence = responsive.detail ?? ""
    if (!/1440x900|1024x768|768x1024|390x844|360x800/.test(viewportEvidence))
      return "Responsive visual review must record the required viewport evidence: 1440x900, 1024x768, 768x1024, 390x844, and 360x800."
  }
}

// Session metadata is persisted in the database on every update, so the state
// fields are bounded to keep a runaway run from growing the session without limit.
const LIMITS = { objective: 8_000, step: 4_000, nextAction: 4_000, task: 2_000, result: 20_000, detail: 4_000, name: 200, workers: 50, checks: 50 } as const
const clamp = (value: string | undefined, max: number) => (value === undefined ? undefined : value.slice(0, max))

export const State = Schema.Struct({
  phase: Schema.Literals([
    "planning",
    "delegating",
    "executing",
    "inspecting",
    "verifying",
    "retrying",
    "completed",
    "blocked",
  ]),
  objective: Schema.String,
  currentStep: Schema.String,
  workers: Schema.Array(Worker),
  verification: Schema.Array(Verification),
  nextAction: Schema.String,
  projectContext: Schema.String.pipe(Schema.optional),
  updatedAt: Schema.Number,
})
export type State = typeof State.Type

export const Input = Schema.Struct({
  action: Schema.Literals(["set", "patch", "clear"]),
  phase: Schema.Literals([
    "planning",
    "delegating",
    "executing",
    "inspecting",
    "verifying",
    "retrying",
    "completed",
    "blocked",
  ]).pipe(Schema.optional),
  objective: Schema.String.pipe(Schema.optional),
  currentStep: Schema.String.pipe(Schema.optional),
  workers: Schema.Array(Worker).pipe(Schema.optional),
  verification: Schema.Array(Verification).pipe(Schema.optional),
  nextAction: Schema.String.pipe(Schema.optional),
  projectContext: Schema.String.pipe(Schema.optional),
})
export type Input = typeof Input.Type

export const Output = Schema.Struct({
  state: Schema.NullOr(State),
})
export type Output = typeof Output.Type

const stateFromMetadata = (metadata: Record<string, unknown> | undefined): State | undefined => {
  const value = metadata?.laya
  if (!value || typeof value !== "object") return undefined
  return value as State
}

const mergeState = (current: State | undefined, input: Input): State => {
  const now = Date.now()
  const base: State = current ?? {
    phase: input.phase ?? "planning",
    objective: input.objective ?? "",
    currentStep: input.currentStep ?? "",
    workers: input.workers ?? [],
    verification: input.verification ?? [],
    nextAction: input.nextAction ?? "",
    updatedAt: now,
  }

  if (input.action === "clear") return base

  return {
    phase: input.phase ?? base.phase,
    objective: input.objective ?? base.objective,
    currentStep: input.currentStep ?? base.currentStep,
    workers: input.workers ?? base.workers,
    verification: input.verification
      ? input.verification.map((check) => ({
          ...check,
          ...(check.status === "passed" || check.status === "failed" ? { checkedAt: check.checkedAt ?? now } : {}),
        }))
      : base.verification,
    nextAction: input.nextAction ?? base.nextAction,
    projectContext: input.projectContext === undefined ? base.projectContext : input.projectContext.slice(0, 12000),
    updatedAt: now,
  }
}

export const description = [
  "Update Laya's live orchestration state for the current session.",
  "Use this throughout autonomous work so the user can see the actual phase, objective, workers, verification and next action.",
  "When a worker returns, update its attempt history and final status/result. Preserve all previous attempts; never erase failed attempts when retrying.",
  "A retry is a new child session linked to the same logical worker. Keep the logical worker ID stable and append a new attempt with its session ID, model, and timestamps.",
  "After recording the result, inspect the worker's actual changes and publish verification checks. Never mark the overall objective completed just because workers returned.",
  "Completion is gated: every worker must be completed and every verification check must be passed before phase=completed. For build/website/UI work, completion additionally requires visible Chrome visual smoke-test evidence and a passed visual responsive review covering 1440x900, 1024x768, 768x1024, 390x844, and 360x800.",
  "Responsive verification must be visual in Chrome, not inferred from CSS/static checks or background-only automation. If any check fails, keep the task incomplete, ask Laya for the next corrective action, apply it, and rerun the full smoke-test loop.",
  "projectContext is durable, project-scoped context stored in .piersalle/PROJECT_CONTEXT.md and mirrored into session metadata. Record stable architecture decisions, constraints, important file locations, and current implementation facts. Keep it concise and factual; never store credentials or secrets. Maximum 12,000 characters.",
  "Do not use this as decoration: only report work that is actually being performed or verified.",
].join("\n")

export const Plugin = {
  id: "piersalle.tool.laya",
  effect: Effect.fn("LayaTool.Plugin")(function* (ctx: Context) {
    const sessions = yield* Session.Service
    const projectContextDirectory = path.join(ctx.location.directory, ".piersalle")
    const projectContextPath = path.join(projectContextDirectory, "PROJECT_CONTEXT.md")
    const ensureProjectContextDirectory = async () => {
      await fs.mkdir(projectContextDirectory, { recursive: true })
      const stat = await fs.lstat(projectContextDirectory)
      if (!stat.isDirectory() || stat.isSymbolicLink()) throw new Error("Project context directory must be a real directory inside the project")
    }
    const readProjectContext = () => Effect.promise(() =>
      readProjectContextFile(projectContextDirectory, projectContextPath),
    )

    yield* ctx.tool
      .transform((editor) => {
        editor.add({
          name,
          options: { codemode: false },
          description,
          input: Input,
          output: Output,
          execute: (input, context) =>
            Effect.gen(function* () {
              const session = yield* sessions
                .get(context.sessionID)
                .pipe(
                  Effect.mapError(
                    (error) => new ToolFailure({ message: `Laya session not found: ${context.sessionID}`, error }),
                  ),
                )

              if ((input.workers?.length ?? 0) > LIMITS.workers)
                return yield* new ToolFailure({ message: `At most ${LIMITS.workers} workers can be tracked at once.` })
              if ((input.verification?.length ?? 0) > LIMITS.checks)
                return yield* new ToolFailure({ message: `At most ${LIMITS.checks} verification checks can be tracked at once.` })
              const current = stateFromMetadata(session.metadata)
              if (input.projectContext !== undefined && input.projectContext.length > 12000)
                return yield* new ToolFailure({ message: "projectContext exceeds the 12,000-character limit. Store a concise summary instead." })
              const diskContext = input.projectContext === undefined && current?.projectContext === undefined
                ? yield* readProjectContext()
                : undefined
              const effectiveInput = input.projectContext === undefined && current?.projectContext === undefined && diskContext
                ? { ...input, projectContext: diskContext }
                : input
              if (input.projectContext !== undefined) {
                yield* Effect.tryPromise({
                  try: async () => {
                    await ensureProjectContextDirectory()
                    const temporary = projectContextPath + ".tmp-" + crypto.randomUUID()
                    await fs.writeFile(temporary, input.projectContext!, { encoding: "utf8", mode: 0o600 })
                    await fs.rename(temporary, projectContextPath)
                  },
                  catch: (error) => new ToolFailure({ message: "Unable to persist project context", error }),
                })
              }
              if (input.verification) {
                const transitionIssue = verificationTransitionIssue(current, input.verification)
                if (transitionIssue) return yield* new ToolFailure({ message: transitionIssue })
                for (const check of input.verification) {
                  const issue = verificationIssue(check)
                  if (issue) return yield* new ToolFailure({ message: issue })
                }
              }
              const bounded: Input = {
                ...effectiveInput,
                objective: clamp(effectiveInput.objective, LIMITS.objective),
                currentStep: clamp(effectiveInput.currentStep, LIMITS.step),
                nextAction: clamp(effectiveInput.nextAction, LIMITS.nextAction),
                workers: effectiveInput.workers?.map((worker) => ({
                  ...worker,
                  task: worker.task.slice(0, LIMITS.task),
                  result: clamp(worker.result, LIMITS.result),
                  attempts: worker.attempts?.map((attempt) => ({ ...attempt, result: clamp(attempt.result, LIMITS.result) })),
                })),
                verification: effectiveInput.verification?.map((check) => ({
                  ...check,
                  name: check.name.slice(0, LIMITS.name),
                  detail: clamp(check.detail, LIMITS.detail),
                })),
              }
              const next = mergeState(current, bounded)
              const completionError = completionIssue(next)
              if (completionError) {
                return yield* new ToolFailure({
                  message: `${completionError} Keep the task incomplete and set nextAction to the corrective step. If the failure came from a worker, ask Laya for the next corrective action, apply it, then rerun the full verification loop.`,
                })
              }
              if (next.phase === "completed") {
                // The state must also be internally consistent: worker attempt history,
                // attempt counters and verification evidence have to agree.
                const failed = evaluateLayaState(next).filter((finding) => !finding.passed)
                if (failed.length > 0)
                  return yield* new ToolFailure({
                    message: `Laya state is inconsistent: ${failed.map((finding) => finding.detail).join(" ")}`,
                  })
              }

              if (input.action === "clear") {
                const metadata = { ...(session.metadata ?? {}) }
                delete metadata.laya
                yield* sessions.setMetadata({ sessionID: context.sessionID, metadata })
                return {
                  output: { state: null },
                  content: "Laya state cleared.",
                  metadata: { state: null },
                }
              }

              const metadata = { ...(session.metadata ?? {}), laya: next }
              yield* sessions.setMetadata({ sessionID: context.sessionID, metadata })

              return {
                output: { state: next },
                content: `Laya ${next.phase}: ${next.currentStep || next.objective || "state updated"}`,
                metadata: { state: next },
              }
            }).pipe(
              Effect.mapError((error) =>
                error instanceof ToolFailure ? error : new ToolFailure({ message: "Unable to update Laya state", error }),
              ),
            ),
        })
      })
      .pipe(Effect.orDie)
  }),
}
