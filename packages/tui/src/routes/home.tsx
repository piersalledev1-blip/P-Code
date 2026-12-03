import { Prompt, type PromptRef } from "../component/prompt"
import { createEffect, createMemo, createSignal, onMount, Show, untrack } from "solid-js"
import { useArgs } from "../context/args"
import { useRouteData } from "../context/route"
import { usePromptRef } from "../context/prompt"
import { useLocal } from "../context/local"
import { useEditorContext } from "../context/editor"
import { useData } from "../context/data"
import { useLocation } from "../context/location"
import { FormPrompt } from "./session/form"
import { Slot } from "../plugin/render"
import { useTheme } from "../context/theme"

let once = false
const placeholder = {
  normal: ["Fix a TODO in the codebase", "What is the tech stack of this project?", "Fix broken tests"],
  shell: ["ls -la", "git status", "pwd"],
}

export function Home() {
  const route = useRouteData("home")
  const promptRef = usePromptRef()
  const [ref, setRef] = createSignal<PromptRef | undefined>()
  const args = useArgs()
  const local = useLocal()
  const editor = useEditorContext()
  const data = useData()
  const location = useLocation()
  const theme = useTheme()
  // Global MCP elicitations can arrive without a session route, so keep them reachable from Home.
  const currentLocation = () => route.location ?? data.location.default()
  const forms = createMemo(() => data.session.form.list("global", currentLocation()) ?? [])
  let sent = false

  // Track only the route location and (when absent) the default location; location.set
  // reads other signals internally and tracking them would re-assert the route location
  // after the user overrides it with /cd.
  createEffect(() => {
    const target = currentLocation()
    untrack(() => location.set(target))
  })

  onMount(() => {
    editor.clearSelection()
  })

  const bind = (r: PromptRef | undefined) => {
    setRef(r)
    promptRef.set(r)
    if (once || !r || route.prompt || !args.prompt) return
    r.set({ text: args.prompt, files: [], agents: [], pasted: [] })
    once = true
  }

  createEffect(() => {
    const composer = ref()
    const prompt = route.prompt
    if (!composer || prompt?.text === undefined) return
    untrack(() => composer.set(prompt))
  })

  // Wait for everything submit needs before auto-submitting --prompt; it runs once.
  createEffect(() => {
    const r = ref()
    if (sent) return
    if (!r) return
    if (!local.model.ready || !local.model.catalogReady) return
    if (!local.agent.current() || !local.model.current()) return
    if (!args.prompt) return
    if (r.current.text !== args.prompt) return
    sent = true
    r.submit()
  })

  return (
    <>
      <box flexGrow={1} flexDirection="column" paddingLeft={2} paddingRight={2} paddingTop={1}>
        <box flexDirection="row" height={3} flexShrink={0} alignItems="center">
          <box width={18} flexShrink={0}><text fg={theme.text.action.primary.base}>PIERSALLE CODE</text></box>
          <box flexGrow={1} />
          <box flexDirection="row" gap={2}>
            <text fg={theme.text.muted}>LAYA</text><text fg={theme.text.feedback.success.base}>● ACTIVE</text><text fg={theme.text.muted}>BUILD MODE</text>
          </box>
        </box>
        <box flexGrow={1} minHeight={0} flexDirection="row" gap={2}>
          <box width={26} flexShrink={0} flexDirection="column" gap={1}>
            <text fg={theme.text.muted}>PROJECTS</text>
            <box border={["left"]} borderColor={theme.background.action.primary.focused} paddingLeft={1} flexDirection="column">
              <text fg={theme.text.action.primary.base}>● default</text><text fg={theme.text.muted}>{location.current?.directory ?? "No project directory"}</text>
            </box>
            <box border={["left"]} borderColor={theme.border.base} paddingLeft={1} flexDirection="column">
              <text fg={theme.text.muted}>+ Open project</text><text fg={theme.text.muted}>⌘ P  project switcher</text>
            </box>
            <box flexGrow={1} />
            <box border={["top"]} borderColor={theme.border.base} paddingTop={1}>
              <text fg={theme.text.muted}>WORKSPACE</text><text fg={theme.text.muted}>Files   Changes   Tasks</text>
            </box>
          </box>
          <box flexGrow={1} minWidth={0} flexDirection="column">
            <text fg={theme.text.muted}>PERSONAL AI WORKSPACE</text><box height={1} />
            <box borderStyle="rounded" borderColor={theme.background.action.primary.focused} paddingLeft={2} paddingRight={2} paddingTop={1} paddingBottom={1} flexShrink={0}>
              <text fg={theme.text.action.primary.base}>What do you want to build?</text><box height={1} />
              <Prompt ref={bind} placeholders={placeholder} disabled={forms().length > 0} />
            </box>
            <box height={1} />
            <box flexDirection="row" gap={2} flexGrow={1} minHeight={0}>
              <box flexGrow={1} borderStyle="rounded" borderColor={theme.border.base} paddingLeft={2} paddingRight={2} paddingTop={1}>
                <text fg={theme.text.muted}>Laya orchestration</text><box height={1} />
                <text fg={theme.text.feedback.success.base}>● Watching the workspace</text>
                <text fg={theme.text.muted}>Plans before models act.</text><text fg={theme.text.muted}>Routes tasks to the right model.</text><text fg={theme.text.muted}>Keeps execution moving until done.</text>
              </box>
              <box flexGrow={1} borderStyle="rounded" borderColor={theme.border.base} paddingLeft={2} paddingRight={2} paddingTop={1}>
                <text fg={theme.text.muted}>Current model</text><box height={1} />
                <text fg={theme.text.action.primary.base}>{local.model.current()?.modelID ?? "No model selected"}</text>
                <text fg={theme.text.muted}>Agent: {local.agent.current()?.name ?? "—"}</text><text fg={theme.text.muted}>Provider pool ready</text>
              </box>
            </box>
          </box>
          <box width={30} flexShrink={0} flexDirection="column" gap={1}>
            <text fg={theme.text.muted}>LAYA CONTROL</text>
            <box borderStyle="rounded" borderColor={theme.background.action.primary.focused} paddingLeft={2} paddingRight={2} paddingTop={1}>
              <text fg={theme.text.action.primary.base}>Autonomous build loop</text>
              <text fg={theme.text.muted}>1. Understand</text><text fg={theme.text.muted}>2. Plan</text><text fg={theme.text.muted}>3. Delegate</text><text fg={theme.text.muted}>4. Execute</text><text fg={theme.text.muted}>5. Verify</text><text fg={theme.text.muted}>6. Continue / finish</text>
            </box>
            <box borderStyle="rounded" borderColor={theme.border.base} paddingLeft={2} paddingRight={2} paddingTop={1}>
              <text fg={theme.text.muted}>MODEL ROUTING</text><text fg={theme.text.muted}>Multiple models can work</text><text fg={theme.text.muted}>under one Laya plan.</text>
            </box>
            <box flexGrow={1} />
            <text fg={theme.text.muted}>/help  /models  /projects  /laya</text>
          </box>
        </box>
      </box>
      <box width="100%" flexShrink={0}><Slot path="home.footer" /></box>
      <Show when={forms()[0]?.id} keyed>
        {(_) => {
          const form = forms()[0]
          return form ? (
            <box position="absolute" zIndex={2000} left={0} right={0} bottom={1} paddingLeft={2} paddingRight={2}>
              <box width="100%"><FormPrompt form={form} /></box>
            </box>
          ) : null
        }}
      </Show>
    </>
  )
}
