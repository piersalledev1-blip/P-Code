<a id="readme-top"></a>

<p align="center">
  <img src=".github/assets/banner.webp" alt="Piersalle Code — an independent AI coding environment with a peer key pool" width="100%" />
</p>

<p align="center">
  <img src="https://img.shields.io/badge/TypeScript-3178C6?style=flat-square&amp;logo=typescript&amp;logoColor=white" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Bun-1.4.4-000000?style=flat-square&amp;logo=bun&amp;logoColor=white" alt="Bun 1.4.4" />
  <img src="https://img.shields.io/badge/Platform-Desktop%20%7C%20Web%20%7C%20CLI-4c566a?style=flat-square" alt="Platform: Desktop, Web, CLI" />
  <img src="https://img.shields.io/badge/License-MIT-3fb950?style=flat-square&amp;logo=opensourceinitiative&amp;logoColor=white" alt="License: MIT" />
  <img src="https://img.shields.io/badge/Status-Active%20development-e8a363?style=flat-square" alt="Status: Active development" />
</p>

<h3 align="center">Your sessions. Your providers. Your keys.</h3>

<p align="center">
  <em>An independent AI-powered coding environment built from the OpenCode codebase — with Laya orchestration, a peer multi-key provider pool, and OS-vaulted secrets.</em>
</p>

<p align="center">
  <a href="#quick-start"><strong>Quick start</strong></a> &middot;
  <a href="#multi-key-manager"><strong>Key manager</strong></a> &middot;
  <a href="#documentation"><strong>Documentation</strong></a> &middot;
  <a href="#project-status"><strong>Status</strong></a> &middot;
  <a href="https://github.com/piersalledev1-blip/P-Code/issues">Issues</a>
</p>

---

**Piersalle Code** is an independent AI-powered coding environment built from the open-source [OpenCode](https://github.com/anomalyco/opencode) codebase and extended with a distinct product identity and additional workflows. It is **not** an official OpenCode product and is not affiliated with the OpenCode maintainers.

This repository contains the application source code. It does not contain API credentials — each person configures their own provider credentials locally.

## Why Piersalle Code

| Capability | What it gives you |
| --- | --- |
| **Laya orchestration** | Components for coordinating coding work across sessions and workflows. |
| **Peer multi-key manager** | Add, label, rename, and delete up to **five** API keys per provider in **Settings → Providers**. |
| **Rotation on rate limits** | Keys for a provider are equal peers. When a provider replies with HTTP **429**, the pool can rotate to another available key. |
| **OS-vaulted secrets** | Keys are stored through the operating system credential service. Saved secrets are never returned to the settings UI — and Linux has no plaintext fallback. |
| **Provider selection & fallback** | Provider routing with fallback logic, including free-model preference where supported. |
| **Desktop, web & CLI** | A desktop app, a browser-based development interface, and a CLI entry point in one monorepo. |

```mermaid
flowchart LR
    A["Coding session"] --> B["Laya orchestration"]
    B --> C["Provider selection & fallback"]
    C --> D{"Peer key pool<br/>up to 5 keys per provider"}
    D --> E["Key 1"]
    D --> F["Key 2"]
    D --> G["Key N"]
    E -->|"HTTP 429"| F
    F -->|"next peer"| G
    D -.-> H[("OS credential service")]
```

<p align="center">
  <sub>Conceptual view of the documented provider and key-pool features — see <a href="docs/API-KEYS.md">docs/API-KEYS.md</a> for exact behavior and limitations.</sub>
</p>

## Quick start

<table>
  <tr>
    <th align="left">Requirement</th>
    <th align="left">Notes</th>
  </tr>
  <tr>
    <td><strong>Git</strong></td>
    <td>To clone the repository.</td>
  </tr>
  <tr>
    <td><strong>Bun 1.4.4</strong></td>
    <td>The version pinned in <code>package.json</code> (<code>packageManager</code>) is the recommended toolchain.</td>
  </tr>
  <tr>
    <td><strong>Desktop dev environment</strong></td>
    <td>Native build dependencies required by Electron and the packages in this monorepo.</td>
  </tr>
  <tr>
    <td><strong>Linux Secret Service</strong></td>
    <td>A working credential provider and an active user session are required for secure API-key storage.</td>
  </tr>
</table>

<br/>

**1. Clone the repository**

```bash
git clone https://github.com/piersalledev1-blip/P-Code.git
cd P-Code
```

**2. Install dependencies** — from the repository root. The committed lockfile keeps collaborator installs consistent.

```bash
bun install
```

**3. Run the app**

| Goal | Command |
| --- | --- |
| Desktop development app | `bun run dev:desktop` |
| Web interface | `bun run dev:web` |
| CLI development entry point | `bun run dev` |

The desktop and web development servers print their local address or launch information in the terminal. Keep the terminal process running while using the development app.

## Multi-key manager

1. Open Piersalle Code and go to **Settings → Providers**.
2. Select or enter the provider ID supported by the application.
3. Enter an API key and give it a recognizable label.
4. Add more keys for that same provider if needed — up to **five**.
5. Choose a model from that provider and use it in a coding session.

| Behavior | Detail |
| --- | --- |
| **Key hierarchy** | None — all keys for a provider are equal peers (no primary or backup designation). |
| **Rate-limit rotation** | The runtime key pool can try another available key after an HTTP 429 response. |
| **Quota responses** | Provider-specific quota errors that use other HTTP status codes require additional classification and may not rotate automatically yet. |
| **In the UI** | Saved keys are masked; the settings list returns metadata, not full secret values. |
| **At rest** | Secrets live in the OS credential service via the keyring integration. Metadata such as provider ID, label, key ID, and creation time is stored separately. |

> [!WARNING]
> Never commit API keys, `.env` files, local credential stores, or personal configuration to this repository. When sharing logs or screenshots, inspect and redact them first. Use test credentials only in local development.

More detail: [`docs/API-KEYS.md`](docs/API-KEYS.md).

## Development checks

Run the root typecheck workflow:

```bash
bun run typecheck
```

Lint or run both checks together:

```bash
bun run lint
bun run check   # lint + typecheck
```

The repository has package-specific tests and checks. Run tests from the relevant package directory — the root `test` script is intentionally **not** a test runner and exits with an error if invoked.

> [!NOTE]
> Package scripts live in each package's `package.json`. For example, the desktop app is in `packages/desktop`, the web app in `packages/app`, and the CLI in `packages/cli`.

## Build & packaging

Desktop and CLI packaging are handled by their package scripts. From the repository root:

```bash
bun --cwd packages/desktop run build
bun --cwd packages/cli run build
```

Builds may require substantial free disk space and platform-specific native dependencies. A successful typecheck does **not** mean a distributable installer has been produced — no prebuilt installer is promised by this source repository.

## Repository map

| Path | Contents |
| --- | --- |
| `packages/desktop` | Desktop application |
| `packages/app` | Web interface |
| `packages/cli` | CLI entry point |
| `packages/*` | Shared packages, plugins, and tooling |
| `services/` | Supporting services |
| `docs/` | Focused guides (API keys, development) |

## Security

- Do not add real API keys, passwords, tokens, private certificates, or personal data to commits or issues.
- API-key secrets belong in the operating system credential store — not in source files or ordinary settings files.
- On Linux, do not replace the Secret Service requirement with plaintext storage.
- Report security issues privately to the repository owner rather than publishing working credentials or exploit details in an issue.

See [`SECURITY.md`](SECURITY.md).

## Project status

> [!IMPORTANT]
> Piersalle Code is under **active, iterative development**. Not every planned feature has completed desktop visual testing or release packaging. Check the latest commits and project notes for the verified implementation state before treating any workflow as production-ready.

The source tree includes upstream OpenCode functionality alongside Piersalle-specific modifications. There are no release artifacts promised here; build from source using the commands above.

## Documentation

| Document | What's inside |
| --- | --- |
| [`docs/API-KEYS.md`](docs/API-KEYS.md) | Key manager, storage, and rotation details |
| [`docs/DEVELOPMENT.md`](docs/DEVELOPMENT.md) | Environment setup and contribution workflow |
| [`CONTRIBUTING.md`](CONTRIBUTING.md) | Contribution guidelines |
| [`SECURITY.md`](SECURITY.md) | Security policy |
| [`CHANGELOG.md`](CHANGELOG.md) | Change history |
| [GitHub Issues](https://github.com/piersalledev1-blip/P-Code/issues) | Bug reports and feature requests |

<sub>Translated copies of the upstream README exist as <code>README.&lt;lang&gt;.md</code> (Arabic, German, Spanish, French, Japanese, Korean, Portuguese, Russian, Chinese, and more). This English README is the canonical version for Piersalle Code; translations may lag behind.</sub>

## License & attribution

Piersalle Code is derived from [OpenCode](https://github.com/anomalyco/opencode), which is distributed under the **MIT License**. The original license and copyright notice are retained in [`LICENSE`](LICENSE). Piersalle-specific changes are provided subject to the applicable license terms — see upstream notices and individual package licenses where present.

Piersalle Code is an independent project and is not affiliated with, or endorsed by, the OpenCode maintainers.

---

<p align="center">
  <sub>Maintained by <a href="https://github.com/piersalledev1-blip">piersalledev1-blip</a> &middot; Built on OpenCode &middot; MIT licensed</sub>
</p>

<p align="center">
  <a href="#readme-top">Back to top ↑</a>
</p>
