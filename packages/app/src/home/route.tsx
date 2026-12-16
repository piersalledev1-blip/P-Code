import { ScrollView } from "@opencode/ui/scroll-view"
import { onMount, For, Show } from "solid-js"
import { useLayout } from "@/shell/state/layout"
import { useSettings } from "@/settings/model"
import { useProjectNavigation } from "@/shell/project-navigation"
import { ProjectLanding } from "./projects/landing"
import { createHomeController } from "./model"
import { createHomeProjectsController } from "./projects/controller"
import { createHomeScrollController } from "./scroll"
import { createHomeSessionSearchController } from "./sessions/search"
import { createHomeSessionsController } from "./sessions/controller"
import { HomeSessions } from "./sessions/region"

export function Home() {
  const settings = useSettings()

  const projectNavigation = useProjectNavigation()

  return (
    <Show when={settings.ready()}>
      <Show when={projectNavigation()} fallback={<HomeOverview />}>
        <ProjectLanding />
      </Show>
    </Show>
  )
}

function HomeOverview() {
  const layout = useLayout()
  const home = createHomeController()
  const projects = createHomeProjectsController(home)
  const sessions = createHomeSessionsController(home)
  const search = createHomeSessionSearchController(home, sessions)

  onMount(() => {
    if (layout.home.searchFocus.take()) search.query.focus()
  })

  return <HomeView projects={projects} sessions={sessions} search={search} />
}

export function HomeView(props: {
  projects: ReturnType<typeof createHomeProjectsController>
  sessions: ReturnType<typeof createHomeSessionsController>
  search: ReturnType<typeof createHomeSessionSearchController>
}) {
  const scroll = createHomeScrollController(props.sessions.data.groups)
  const server = () => props.projects.server.list()[0]
  const projectList = () => props.projects.project.list()

  return (
    <div class="flex min-h-0 flex-1 flex-col overflow-hidden bg-[#0b1020] text-[#f5f7fb]">
      <header class="flex shrink-0 items-center justify-between border-b border-[#2f3b54] bg-[#111827] px-5 py-4">
        <div class="flex items-center gap-4">
          <div class="flex h-10 w-10 items-center justify-center rounded-xl bg-[#8b6cff] text-base font-black text-white shadow-[0_0_0_4px_rgba(139,108,255,0.14)]">P</div>
          <div>
            <div class="text-[16px] font-bold tracking-tight text-white">Piersalle Code</div>
            <div class="text-[12px] text-[#c2cada]">Personal AI coding workspace</div>
          </div>
        </div>
        <div class="flex items-center gap-3">
          <span class="rounded-full border border-[#8b6cff] bg-[#8b6cff]/20 px-3 py-1.5 text-[10px] font-bold tracking-wide text-[#e5ddff]">LAYA ACTIVE</span>
          <a href="/agents" class="rounded-lg border border-[#6653b7] px-3 py-2 text-[11px] font-bold text-[#e5ddff] hover:bg-[#33275f]">Agents workspace</a>
          <span class="hidden text-[11px] font-medium text-[#c2cada] md:block">Autonomous build mode</span>
        </div>
      </header>

      <ScrollView
        class="min-h-0 flex-1"
        thumbContainer={scroll.viewport.thumbTrack()}
        thumbHoverTarget={scroll.viewport.hoverTarget()}
        viewportRef={scroll.viewport.setViewport}
        onScroll={(event) => scroll.viewport.update(event.currentTarget.scrollTop)}
      >
        <main class="mx-auto w-full max-w-[1440px] px-5 py-7 md:px-8 lg:px-10">
          <div class="mb-7 grid gap-5 lg:grid-cols-[minmax(0,1fr)_350px]">
            <section class="rounded-2xl border border-[#52617a] bg-[#182235] p-7 shadow-[0_20px_60px_rgba(0,0,0,0.32)]">
              <div class="mb-3 inline-flex rounded-md bg-[#8b6cff]/20 px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.18em] text-[#e5ddff]">Laya command centre</div>
              <h1 class="max-w-2xl text-3xl font-bold tracking-tight text-white md:text-4xl">Tell Laya what you want to build.</h1>
              <p class="mt-3 max-w-2xl text-[14px] leading-6 text-[#d1d8e4]">
                Describe the outcome. Laya plans the work, delegates it to the right workers, verifies the result, and continues when more work is needed.
              </p>

              <div class="mt-6 rounded-xl border border-[#687791] bg-[#2b3749] p-3">
                <div class="mb-2 flex items-center justify-between px-1">
                  <div class="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.16em] text-[#e1e6ee]">
                    <span class="h-2 w-2 rounded-full bg-[#5fe39a] shadow-[0_0_0_3px_rgba(95,227,154,0.15)]" />
                    Ready for a new build
                  </div>
                  <span class="text-[10px] font-medium text-[#bfc9d8]">START HERE</span>
                </div>
                <div class="overflow-hidden rounded-lg border border-[#435272] bg-[#111827]">
                  <HomeSessions sessions={props.sessions} search={props.search} scroll={scroll} />
                </div>
              </div>
            </section>

            <aside class="space-y-4">
              <div class="rounded-2xl border border-[#34425b] bg-[#151d2b] p-5">
                <div class="text-[11px] font-bold uppercase tracking-[0.18em] text-[#d6dde8]">How Laya works</div>
                <div class="mt-4 space-y-2.5 text-[12px]">
                  <div class="flex items-center gap-3 rounded-lg bg-[#253149] px-3 py-2.5"><span class="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#8b6cff] text-[10px] font-bold text-white">1</span><span class="font-medium text-white">Understand the goal</span></div>
                  <div class="flex items-center gap-3 rounded-lg bg-[#1d2739] px-3 py-2.5"><span class="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#52617a] text-[10px] font-bold text-white">2</span><span class="font-medium text-[#e5e9f0]">Plan and split the work</span></div>
                  <div class="flex items-center gap-3 rounded-lg bg-[#1d2739] px-3 py-2.5"><span class="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#52617a] text-[10px] font-bold text-white">3</span><span class="font-medium text-[#e5e9f0]">Delegate to models</span></div>
                  <div class="flex items-center gap-3 rounded-lg bg-[#1d2739] px-3 py-2.5"><span class="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#52617a] text-[10px] font-bold text-white">4</span><span class="font-medium text-[#e5e9f0]">Execute and inspect</span></div>
                  <div class="flex items-center gap-3 rounded-lg bg-[#1d2739] px-3 py-2.5"><span class="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#52617a] text-[10px] font-bold text-white">5</span><span class="font-medium text-[#e5e9f0]">Verify and continue</span></div>
                </div>
              </div>

              <div class="rounded-2xl border border-[#34425b] bg-[#151d2b] p-5">
                <div class="flex items-center justify-between">
                  <span class="text-[11px] font-bold uppercase tracking-[0.18em] text-[#d6dde8]">Model workers</span>
                  <span class="rounded-full bg-[#173d2d] px-2 py-1 text-[9px] font-bold text-[#73e8aa]">ROUTING READY</span>
                </div>
                <div class="mt-4 space-y-2">
                  <div class="flex items-center justify-between rounded-lg border border-[#40506b] bg-[#1d2739] px-3 py-3"><span class="text-[12px] font-semibold text-white">Primary worker</span><span class="text-[10px] font-medium text-[#c4ccda]">Local / Ollama</span></div>
                  <div class="flex items-center justify-between rounded-lg border border-[#40506b] bg-[#1d2739] px-3 py-3"><span class="text-[12px] font-semibold text-white">Fallback pool</span><span class="text-[10px] font-medium text-[#c4ccda]">Multi-key ready</span></div>
                </div>
              </div>
            </aside>
          </div>

          <section>
            <div class="mb-4 flex items-end justify-between">
              <div>
                <div class="text-[10px] font-bold uppercase tracking-[0.2em] text-[#aeb9c9]">Projects</div>
                <div class="mt-1 text-xl font-bold text-white">Your workspaces</div>
              </div>
              <div class="rounded-full border border-[#2f3b54] bg-[#111827] px-3 py-1.5 text-[10px] font-semibold text-[#c5cfdd]">{projectList().length} active project{projectList().length === 1 ? "" : "s"}</div>
            </div>

            <div class="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              <For each={projectList()}>
                {(project) => (
                  <button
                    class="group rounded-2xl border border-[#34425b] bg-[#151d2b] p-5 text-left transition hover:-translate-y-0.5 hover:border-[#9b83ff] hover:bg-[#1d2739] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9b83ff]"
                    onClick={() => server() && props.projects.project.select(server()!, project.worktree)}
                  >
                    <div class="flex items-start justify-between gap-3">
                      <div class="flex h-11 w-11 items-center justify-center rounded-xl border border-[#59677f] bg-[#253149] text-[#ded6ff]">⌘</div>
                      <span class="rounded-full border border-[#52617a] bg-[#1d2739] px-2 py-1 text-[9px] font-bold text-[#d0d8e4]">OPEN</span>
                    </div>
                    <div class="mt-5 truncate text-[15px] font-bold text-white">{project.worktree.split("/").pop() ?? project.worktree}</div>
                    <div class="mt-1 truncate text-[11px] text-[#c0c9d7]">{project.worktree}</div>
                    <div class="mt-5 flex items-center gap-2 text-[10px] font-semibold text-[#72e6a7]"><span class="h-1.5 w-1.5 rounded-full bg-[#72e6a7]" /> Ready for Laya</div>
                  </button>
                )}
              </For>
              <Show when={server()}>
                <button
                  class="rounded-2xl border-2 border-dashed border-[#4b5c78] bg-[#0f1622] p-5 text-left transition hover:border-[#9b83ff] hover:bg-[#171e2a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9b83ff]"
                  onClick={() => props.projects.project.choose(server()!)}
                >
                  <div class="flex h-11 w-11 items-center justify-center rounded-xl border border-[#53627a] bg-[#1d2739] text-2xl font-light text-[#d2d9e5]">+</div>
                  <div class="mt-5 text-[15px] font-bold text-white">Add a project</div>
                  <div class="mt-1 text-[11px] text-[#c0c9d7]">Bring another workspace under Laya.</div>
                </button>
              </Show>
            </div>
          </section>

          <section class="mt-8 grid gap-4 md:grid-cols-3">
            <div class="rounded-2xl border border-[#34425b] bg-[#151d2b] p-5">
              <div class="text-[10px] font-bold uppercase tracking-wider text-[#aeb9c9]">Active plan</div>
              <div class="mt-2 text-xl font-bold text-white">Autonomous</div>
              <div class="mt-1 text-[11px] text-[#c0c9d7]">Laya owns the task loop.</div>
            </div>
            <div class="rounded-2xl border border-[#34425b] bg-[#151d2b] p-5">
              <div class="text-[10px] font-bold uppercase tracking-wider text-[#aeb9c9]">Provider routing</div>
              <div class="mt-2 text-xl font-bold text-white">Multi-key</div>
              <div class="mt-1 text-[11px] text-[#c0c9d7]">Rotate keys before work stops.</div>
            </div>
            <div class="rounded-2xl border border-[#34425b] bg-[#151d2b] p-5">
              <div class="text-[10px] font-bold uppercase tracking-wider text-[#aeb9c9]">Verification</div>
              <div class="mt-2 text-xl font-bold text-white">Always on</div>
              <div class="mt-1 text-[11px] text-[#c0c9d7]">Tests and acceptance checks stay in the loop.</div>
            </div>
          </section>
        </main>
      </ScrollView>

      <footer class="flex shrink-0 items-center justify-between border-t border-[#2f3b54] bg-[#111827] px-5 py-2.5 text-[10px] font-medium text-[#aeb9c9]">
        <span>Piersalle Code · Laya orchestration</span>
        <span>/laya · /projects · /models · /settings</span>
      </footer>
    </div>
  )
}
