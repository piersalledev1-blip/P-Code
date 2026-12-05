# API key management

Piersalle Code includes an in-app key manager under **Settings → Providers**.

## Managing keys

- Add a provider ID, key label, and API key in the settings panel.
- Up to five keys can be registered for each provider.
- Each provider can have a default model used by Piersalle failover (Settings -> Providers -> Provider model defaults).
- Rename or delete an existing key from its row.
- Saved key values are masked in the UI. The list API returns key metadata, not secret values.
- Keys for a provider are equal peers. There is no primary/secondary key hierarchy.

## Storage and rotation

The key manager stores secret values in the operating system credential service through the keyring integration. A separate metadata file stores non-secret fields such as provider ID, label, generated key ID, and creation time. On Linux, a functioning Secret Service implementation is required; the application intentionally does not fall back to writing API keys in plaintext.

The runtime key pool rotates to another key for the same provider after an HTTP 401, 403 or 429 response. Server errors (5xx) and request validation errors (4xx other than 401/403/429) do not rotate keys, so a broken request is not retried against every credential.

Keys are only attached to an explicit, exact provider host allowlist and only over HTTPS (plain HTTP is allowed for localhost providers only). Requests are never followed across redirects. A custom provider base URL that is not on the allowlist receives no pooled key.

The old `pc key` helper no longer stores keys. If a legacy `keys.json` file exists under `~/.config/piersalle-code`, import the keys in the app and delete the file.

## Safety

Never paste real keys into source code, issue descriptions, screenshots, terminal commands, logs, or commits. Use test credentials only in local development. When sharing logs, inspect and redact them first.
