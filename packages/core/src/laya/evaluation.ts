import { verificationIssue, type State } from "../tool/plugin/laya.js"
export type EvaluationFinding = { id: string; passed: boolean; detail: string }
export function evaluateLayaState(state: State): EvaluationFinding[] {
  const findings: EvaluationFinding[] = []
  for (const worker of state.workers) {
    const attempts = worker.attempts ?? []
    const ids = attempts.map((attempt) => attempt.sessionID)
    findings.push({ id: `worker:${worker.id}:attempt-lineage`, passed: ids.length === new Set(ids).size && (!attempts.length || attempts.at(-1)?.sessionID === worker.sessionID), detail: "Attempt session IDs must be unique and the latest attempt must match the worker's active session." })
    findings.push({ id: `worker:${worker.id}:attempt-counter`, passed: !attempts.length || worker.attempt === attempts.length, detail: "The attempt counter must equal the preserved attempt history length." })
    findings.push({ id: `worker:${worker.id}:terminal-state`, passed: worker.status !== "running" || attempts.length === 0 || attempts.at(-1)?.status === "running", detail: "A running logical worker must have a running latest attempt." })
  }
  for (const check of state.verification) {
    const issue = verificationIssue(check)
    findings.push({ id: `verification:${check.name}:evidence`, passed: issue === undefined, detail: issue ?? "Verification evidence is internally consistent." })
  }
  findings.push({ id: "project-context:bounded", passed: (state.projectContext?.length ?? 0) <= 12000, detail: "Persisted project context must not exceed 12,000 characters." })
  if (state.phase === "completed") findings.push({
    id: "lifecycle:completion",
    passed: state.workers.every((worker) => worker.status === "completed") && state.verification.every((check) => check.status === "passed"),
    detail: "A completed Laya run cannot contain unfinished workers or non-passing verification checks.",
  })
  return findings
}
