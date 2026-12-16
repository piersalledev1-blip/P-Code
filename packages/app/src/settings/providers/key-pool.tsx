import { Button } from "@opencode/ui/button"
import { TextInput } from "@opencode/ui/text-input"
import { createSignal, For, onMount, Show, type Component } from "solid-js"
import { useServerSDK } from "@/runtime/server/client"
import { showToast } from "@/shell/notifications/toast"
import { formatServerError } from "@/runtime/server/errors"
import { useLanguage } from "@/runtime/i18n/language"
import { useModels } from "@/providers/models/models"
import "./key-pool.css"

type KeyItem = { id: string; provider: string; label: string; createdAt: number }

export const ProviderKeyPool: Component = () => {
  const sdk = useServerSDK()
  const language = useLanguage()
  const models = useModels()
  const [defaults, setDefaults] = createSignal<Record<string, string>>({})
  const [defaultBusy, setDefaultBusy] = createSignal<string>()
  const [items, setItems] = createSignal<KeyItem[]>([])
  const [provider, setProvider] = createSignal("")
  const [label, setLabel] = createSignal("")
  const [secret, setSecret] = createSignal("")
  const [renaming, setRenaming] = createSignal<string>()
  const [renameValue, setRenameValue] = createSignal("")
  const [busy, setBusy] = createSignal(false)
  const refresh = async () => setItems(await sdk.api["server.piersalle-key"].piersalle.key.list())

  const failoverProviders = ["nvidia", "openrouter", "google"] as const

  const providerLabels: Record<(typeof failoverProviders)[number], string> = {
    nvidia: "NVIDIA · Primary",
    openrouter: "OpenRouter · Fallback 1",
    google: "Google · Fallback 2",
  }

  const loadDefaults = async () => {
    const entries = await sdk.api.config.get({})
    const providers: Record<string, { defaultModel?: string }> = {}

    for (const entry of entries) {
      if (entry.type !== "document" || !entry.info.providers) continue
      Object.assign(providers, entry.info.providers)
    }

    setDefaults(Object.fromEntries(failoverProviders.flatMap((id) => providers[id]?.defaultModel ? [[id, providers[id].defaultModel!]] : [])))
  }

  const setDefault = async (providerID: string, modelID: string) => {
    setDefaultBusy(providerID)

    try {
      await sdk.api.experimental.config.update({
        providerDefaults: { [providerID]: { defaultModel: modelID || null } },
      })
      setDefaults((current) => ({ ...current, [providerID]: modelID }))

      showToast({ title: language.t("settings.providers.keyPool.defaults.saved", { provider: providerID }) ?? `${providerID} default model saved` })
    } catch (error) {
      showToast({
        title: language.t("settings.providers.keyPool.defaults.saveFailed") ?? "Could not save provider default",
        description: formatServerError(error, language.t),
      })
    } finally {
      setDefaultBusy(undefined)
    }
  }

  onMount(() => {
    void loadDefaults().catch((error) =>
      showToast({
        title: language.t("settings.providers.keyPool.defaults.loadFailed") ?? "Could not load provider defaults",
        description: formatServerError(error, language.t),
      }),
    )
    void refresh().catch((error) =>
      showToast({ title: "Could not load API keys", description: formatServerError(error, language.t) }),
    )
  })

  const add = async (event: SubmitEvent) => {
    event.preventDefault()

    if (busy()) return

    setBusy(true)

    try {
      await sdk.api["server.piersalle-key"].piersalle.key.add({ provider: provider(), label: label(), key: secret() })
      setSecret("")
      setLabel("")
      await refresh()
      showToast({ title: "API key added securely" })
    } catch (error) {
      showToast({ title: "Could not add API key", description: formatServerError(error, language.t) })
    } finally {
      setBusy(false)
    }
  }

  const rename = async (id: string) => {
    if (busy()) return

    setBusy(true)

    try {
      await sdk.api["server.piersalle-key"].piersalle.key.rename({ keyID: id, label: renameValue() })
      setRenaming(undefined)
      await refresh()
    } catch (error) {
      showToast({ title: "Could not rename API key", description: formatServerError(error, language.t) })
    } finally {
      setBusy(false)
    }
  }

  const remove = async (item: KeyItem) => {
    if (busy() || !window.confirm(`Delete “${item.label}” for ${item.provider}? This also removes its secret from secure storage.`)) return

    setBusy(true)

    try {
      await sdk.api["server.piersalle-key"].piersalle.key.remove({ keyID: item.id })
      await refresh()
      showToast({ title: "API key deleted" })
    } catch (error) {
      showToast({ title: "Could not delete API key", description: formatServerError(error, language.t) })
    } finally {
      setBusy(false)
    }
  }

  const count = (id: string) => items().filter(item => item.provider === id).length

  return <section class="pc-key-pool settings-section">
    <div class="pc-key-pool-heading">
      <div><h3 class="settings-section-title">Piersalle API key pool</h3><p>Manage up to five equally ranked keys per provider. Secrets are stored in your OS credential vault.</p></div>
      <span class="pc-key-pool-count">{items().length} keys</span>
    </div>
    <div class="provider-key-pool__defaults">
      <div class="provider-key-pool__defaults-heading">
        <h3 class="settings-section-title">{language.t("settings.providers.keyPool.defaults.title") ?? "Provider model defaults"}</h3>
        <p>{language.t("settings.providers.keyPool.defaults.description") ?? "Choose a separate model for each provider. Failover uses these exact selections."}</p>
      </div>
      <For each={failoverProviders}>
        {(providerID) => {
          const choices = () => models.list().filter((item) => item.provider.id === providerID)

          return (
            <label class="provider-key-pool__default">
              <span>{providerLabels[providerID]}</span>
              <select
                value={defaults()[providerID] ?? ""}
                disabled={defaultBusy() === providerID || choices().length === 0}
                onChange={(event) => void setDefault(providerID, event.currentTarget.value)}
              >
                <option value="">
                  {choices().length
                    ? language.t("settings.providers.keyPool.defaults.select") ?? "Select a default model"
                    : language.t("settings.providers.keyPool.defaults.unavailable") ?? "No models available"}
                </option>
                <For each={choices()}>{(item) => <option value={item.id}>{item.name} ({item.id})</option>}</For>
              </select>
            </label>
          )
        }}
      </For>
    </div>
    <form class="pc-key-pool-form" onSubmit={add}>
      <TextInput appearance="base" value={provider()} onInput={event => setProvider(event.currentTarget.value)} placeholder="Provider ID (e.g. google, openai)" aria-label="Provider ID" required />
      <TextInput appearance="base" value={label()} onInput={event => setLabel(event.currentTarget.value)} placeholder="Key name (e.g. Personal, Work)" aria-label="Key name" required />
      <TextInput appearance="base" type="password" value={secret()} onInput={event => setSecret(event.currentTarget.value)} placeholder="Paste API key" aria-label="API key" required autocomplete="new-password" />
      <Button type="submit" variant="neutral" icon="plus" disabled={busy() || !provider().trim() || !label().trim() || !secret().trim() || count(provider().trim().toLowerCase()) >= 5}>Add key</Button>
    </form>
    <Show when={provider().trim() && count(provider().trim().toLowerCase()) >= 5}><p class="pc-key-pool-limit">This provider already has five keys.</p></Show>
    <div class="pc-key-pool-list">
      <Show when={items().length} fallback={<p class="pc-key-pool-empty">No Piersalle-managed keys yet.</p>}>
        <For each={items()}>{item => <div class="pc-key-pool-row">
          <div class="pc-key-pool-info">
            <strong>{item.label}</strong><span>{item.provider}</span><code>••••••••••••••••</code>
          </div>
          <div class="pc-key-pool-actions">
            <Show when={renaming() === item.id} fallback={<Button size="normal" variant="ghost" onClick={() => { setRenaming(item.id); setRenameValue(item.label) }}>Rename</Button>}>
              <TextInput appearance="base" value={renameValue()} onInput={event => setRenameValue(event.currentTarget.value)} aria-label="New key name" />
              <Button size="normal" variant="ghost" disabled={busy() || !renameValue().trim()} onClick={() => void rename(item.id)}>Save</Button>
              <Button size="normal" variant="ghost" onClick={() => setRenaming(undefined)}>Cancel</Button>
            </Show>
            <Button size="normal" variant="ghost" class="pc-key-pool-delete" disabled={busy()} onClick={() => void remove(item)}>Delete</Button>
          </div>
        </div>}</For>
      </Show>
    </div>
    <p class="pc-key-pool-footnote">Keys are peers, not primary or backup credentials. Piersalle Code rotates provider keys on rate limits (HTTP 429). Invalid credentials and unrelated errors do not trigger key rotation.</p>
  </section>
}
