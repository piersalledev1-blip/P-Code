# Piersalle Code

**Piersalle Code** is an independent AI-powered coding environment built from the open-source OpenCode codebase and extended with a distinct product identity and additional workflows. It is not an official OpenCode product and is not affiliated with the OpenCode maintainers.

This repository contains the application source code. It does not contain API credentials. Each person must configure their own provider credentials locally.

## What is included

- Desktop application and web-based development interface.
- AI coding sessions, tools, agents, and project workflows inherited and adapted from the upstream codebase.
- **Laya** orchestration components for coordinating coding work.
- Provider selection and fallback logic, including free-model preference where supported.
- **Piersalle multi-key manager:** add, label, rename, and delete up to five API keys per provider from Settings → Providers.
- Secure API-key storage through the operating system credential service; saved secrets are not returned to the settings UI.
- Peer-key rotation when a provider responds with a rate-limit response (HTTP 429). Provider-specific quota responses using other status codes may not yet trigger rotation.

Some features are still under active development. See the repository issues and the project notes before treating every workflow as production-ready.

## Requirements

- Git
- [Bun](https://bun.sh/) — the version pinned in `package.json` is the recommended version.
- A supported desktop development environment for the desktop app.
- On Linux, a working Secret Service credential provider and an active user session are required for secure API-key storage. Do not replace this with plaintext storage.

## Download the source

```bash
git clone https://github.com/piersalledev1-blip/P-Code.git
cd Piersalle-Code
```

If the repository owner renames or transfers the repository, use its current GitHub clone URL instead.

## Install dependencies

```bash
bun install
```

Run this from the repository root. The lockfile is committed so collaborators can install the same dependency versions.

## Run the application

### Desktop development app

```bash
bun run dev:desktop
```

### Web interface

```bash
bun run dev:web
```

### CLI development entry point

```bash
bun run dev
```

The desktop and web development servers print their local address or launch information in the terminal. Keep the terminal process running while using the development app.

## Configure AI providers and API keys

1. Open Piersalle Code.
2. Open **Settings → Providers**.
3. Select or enter the provider ID supported by the application.
4. Enter an API key and give it a recognizable label.
5. Add additional keys for that same provider if needed (maximum: five).
6. Choose a model from that provider and use it in a coding session.

Keys for one provider are peers; there is no primary or backup designation. When a request is rate-limited with HTTP 429, the key pool can try another available key. Keys are stored using the OS credential service. The settings list displays masked values and metadata, not the saved full secret. Never commit API keys, `.env` files, local credential stores, or personal configuration to this repository.

## Development checks

Run the root typecheck workflow:

```bash
bun run typecheck
```

The repository has package-specific tests and checks. Run tests from the relevant package directory; the root `test` script is intentionally not a test runner.

## Build and packaging

Desktop and CLI packaging are handled by their package scripts. From the repository root:

```bash
bun --cwd packages/desktop run build
bun --cwd packages/cli run build
```

Builds may require substantial free disk space and platform-specific native dependencies. A successful typecheck does not mean a distributable installer has been produced. No prebuilt installer is promised by this source repository.

## Security

- Do not add real API keys, passwords, tokens, private certificates, or personal data to commits or issues.
- API-key secrets belong in the operating system credential store, not in source files or ordinary settings files.
- Report security issues privately to the repository owner rather than publishing working credentials or exploit details in an issue.

## Project status

Piersalle Code is being developed iteratively. The source tree includes upstream functionality and Piersalle-specific modifications. Not every planned feature has completed desktop visual testing or release packaging. Check the latest commit and project notes for the verified implementation state.

## License and upstream attribution

Piersalle Code is derived from [OpenCode](https://github.com/anomalyco/opencode). The upstream project is distributed under the MIT License; the original license and copyright notice are retained in [`LICENSE`](./LICENSE). Piersalle-specific changes are provided subject to the applicable license terms. See upstream notices and individual package licenses where present.
