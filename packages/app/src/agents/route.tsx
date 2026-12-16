import { createResource, createSignal, For, Show } from "solid-js"
import { useNavigate } from "@solidjs/router"
import { useGlobal } from "@/runtime/server/runtime"
import { ServerConnection } from "@/runtime/server/registry"

type Assignment = { id: number; agent: string; task: string }

export function AgentsRoute() {
  const global = useGlobal()
  const navigate = useNavigate()
  const [serverKey, setServerKey] = createSignal("")
  const [directory, setDirectory] = createSignal("")
  const [assignments, setAssignments] = createSignal<Assignment[]>([{ id: 1, agent: "general", task: "" }])
  const [busy, setBusy] = createSignal(false)
  const [error, setError] = createSignal("")
  let nextID = 2
  const servers = () => global.servers.list()
  const activeServer = () => servers().find((item) => ServerConnection.key(item) === serverKey()) ?? servers()[0]
  const ctx = () => {
    const server = activeServer()
    return server ? global.serverCtx(ServerConnection.key(server)) : undefined
  }
  const [agents] = createResource(ctx, async (current) => {
    if (!current) return []
    const result = await current.sdk.api.agent.list()
    return result.data.filter((agent) => agent.mode === "subagent" && !agent.hidden)
  })
  const [projects] = createResource(ctx, async (current) => current?.projects.list() ?? [])
  const addAssignment = () => setAssignments((items) => [...items, { id: nextID++, agent: "general", task: "" }])
  const update = (id: number, patch: Partial<Assignment>) => setAssignments((items) => items.map((item) => item.id === id ? { ...item, ...patch } : item))

  async function dispatch() {
    const current = ctx()
    const project = directory()
    const work = assignments().filter((item) => item.task.trim())
    if (!current) return setError("No connected server is available.")
    if (!project) return setError("Select a project before assigning work.")
    if (!work.length) return setError("Add at least one task.")
    setBusy(true); setError("")
    try {
      const parent = await current.sdk.api.session.create({ location: { directory: project }, title: "Laya · Coordinated agent task", agent: "build" })
      const handoff = [
        "You are Laya, the coordinator for this task. Do not implement every part yourself.",
        "Dispatch each assignment below through the subagent tool, using the exact requested available subagent ID. Dispatch independent assignments in parallel.",
        "For each worker, provide the full task and project context. Keep the parent session as the single source of coordination.",
        "Track every worker in the laya tool, including its logical worker ID, child session ID, model, status, attempt history and concise result.",
        "Wait for worker completion notifications; inspect their actual changes, reconcile conflicts, run verification, and retry failed/blocked work with the subagent retry mechanism.",
        "Do not claim completion until all workers have completed and the required verification has passed. Report blockers explicitly.",
        "\nASSIGNMENTS:",
        ...work.map((item, index) => `${index + 1}. Agent: ${item.agent}\nTask: ${item.task}`),
      ].join("\n\n")
      await current.sdk.api.session.prompt({ sessionID: parent.id, text: handoff })
      const server = activeServer()
      if (server) navigate(`/server/${encodeURIComponent(ServerConnection.key(server))}/session/${parent.id}`)
      setError("")
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not dispatch the assignments.")
    } finally { setBusy(false) }
  }

  return <div class="flex min-h-0 flex-1 flex-col overflow-hidden bg-[#0b1020] text-[#f5f7fb]">
    <header class="flex shrink-0 items-center justify-between border-b border-[#2f3b54] bg-[#111827] px-6 py-4"><div><div class="text-[10px] font-bold uppercase tracking-[0.2em] text-[#a99aff]">Piersalle Code · Workspace</div><h1 class="mt-1 text-2xl font-bold text-white">Agents</h1><p class="mt-1 text-sm text-[#c2cada]">Laya coordinates specialist agents, tracks results and verifies the combined work.</p></div><a href="/" class="rounded-lg border border-[#465574] px-4 py-2 text-sm font-semibold text-[#e2e8f2]">Back to workspace</a></header>
    <main class="mx-auto w-full max-w-5xl flex-1 overflow-y-auto px-6 py-7">
      <section class="rounded-2xl border border-[#34425b] bg-[#151d2b] p-5"><h2 class="text-base font-bold text-white">Execution target</h2><div class="mt-4 grid gap-4 md:grid-cols-2">
        <label class="grid gap-2 text-xs font-semibold text-[#cbd5e1]">Server<select class="rounded-lg border border-[#465574] bg-[#0f1726] px-3 py-3 text-sm text-white" value={serverKey() || (servers()[0] ? ServerConnection.key(servers()[0]) : "")} onChange={(e) => setServerKey(e.currentTarget.value)}><For each={servers()}>{(server) => <option value={ServerConnection.key(server)}>{ServerConnection.key(server)}</option>}</For></select></label>
        <label class="grid gap-2 text-xs font-semibold text-[#cbd5e1]">Project<select class="rounded-lg border border-[#465574] bg-[#0f1726] px-3 py-3 text-sm text-white" value={directory()} onChange={(e) => setDirectory(e.currentTarget.value)}><option value="">Choose a project…</option><For each={projects() ?? []}>{(project) => <option value={project.worktree}>{project.worktree}</option>}</For></select></label>
      </div></section>
      <section class="mt-5 rounded-2xl border border-[#34425b] bg-[#151d2b] p-5"><div class="flex items-center justify-between gap-3"><div><h2 class="text-base font-bold text-white">Task assignments</h2><p class="mt-1 text-xs text-[#aeb9c9]">Assignments are handed to Laya. Laya launches the child sessions and owns coordination.</p></div><button class="rounded-lg border border-[#6653b7] px-3 py-2 text-xs font-bold text-[#d9d0ff]" onClick={addAssignment}>+ Add agent</button></div>
        <div class="mt-4 space-y-3"><For each={assignments()}>{(item) => <div class="grid gap-3 rounded-xl border border-[#40506b] bg-[#1b2638] p-4 md:grid-cols-[190px_minmax(0,1fr)_auto]"><label class="grid gap-2 text-xs font-semibold text-[#cbd5e1]">Agent<select class="rounded-lg border border-[#465574] bg-[#0f1726] px-3 py-3 text-sm text-white" value={item.agent} onChange={(e) => update(item.id, { agent: e.currentTarget.value })}><For each={agents() ?? []}>{(agent) => <option value={agent.id}>{agent.name}</option>}</For></select></label><label class="grid gap-2 text-xs font-semibold text-[#cbd5e1]">Assigned task<textarea rows={3} class="resize-y rounded-lg border border-[#465574] bg-[#0f1726] px-3 py-3 text-sm text-white placeholder:text-[#78869b]" placeholder="Describe exactly what this agent should do…" value={item.task} onInput={(e) => update(item.id, { task: e.currentTarget.value })}/></label><Show when={assignments().length > 1}><button class="self-end rounded-lg px-3 py-2 text-xs font-semibold text-[#fca5a5]" onClick={() => setAssignments((items) => items.filter((entry) => entry.id !== item.id))}>Remove</button></Show></div>}</For></div>
        <Show when={error()}><div role="alert" class="mt-4 rounded-lg border border-[#9b424b] bg-[#3c2029] px-4 py-3 text-sm text-[#ffd1d5]">{error()}</div></Show>
        <div class="mt-5 flex flex-wrap items-center justify-between gap-3"><p class="max-w-xl text-xs leading-5 text-[#aeb9c9]">Laya receives the assignments in one parent session, launches specialist agents concurrently, tracks their work and verifies the result.</p><button disabled={busy() || !assignments().some((item) => item.task.trim())} class="rounded-xl bg-[#8065ed] px-5 py-3 text-sm font-bold text-white disabled:opacity-50" onClick={dispatch}>{busy() ? "Dispatching…" : "Dispatch agents"}</button></div>
      </section>
    </main>
  </div>
}
