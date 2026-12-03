# API key management

Piersalle Code includes an in-app key manager under **Settings → Providers**.

## Managing keys

- Add a provider ID, key label, and API key in the settings panel.
- Up to five keys can be registered for each provider.
- Rename or delete an existing key from its row.
- Saved key values are masked in the UI. The list API returns key metadata, not secret values.
- Keys for a provider are equal peers. There is no primary/secondary key hierarchy.

## Storage and rotation

The key manager stores secret values in the operating system credential service through the keyring integration. A separate metadata file stores non-secret fields such as provider ID, label, generated key ID, and creation time. On Linux, a functioning Secret Service implementation is required; the application intentionally does not fall back to writing API keys in plaintext.

The runtime key pool can rotate to another available key after an HTTP 429 rate-limit response. Some providers report quota exhaustion with other HTTP status codes; those provider-specific cases require additional classification and may not currently rotate automatically.

## Safety

Never paste real keys into source code, issue descriptions, screenshots, terminal commands, logs, or commits. Use test credentials only in local development. When sharing logs, inspect and redact them first.
