# Development guide

## Environment setup

1. Install Git and Bun (use the version declared by the root `package.json`).
2. Clone the repository and enter its root directory.
3. Install dependencies with `bun install`.
4. For desktop development, make sure your OS has the native build dependencies required by Electron and the packages in this monorepo.

## Available root scripts

| Command | Purpose |
| --- | --- |
| `bun run dev:desktop` | Start the desktop application in development mode. |
| `bun run dev:web` | Start the web interface in development mode. |
| `bun run dev` | Start the CLI development entry point. |
| `bun run typecheck` | Run the monorepo typecheck workflow. |

Package scripts live in each package's `package.json`. For example, the desktop app is in `packages/desktop`, the web app is in `packages/app`, and the CLI is in `packages/cli`.

## Suggested contribution workflow

1. Create a feature branch.
2. Make a focused change and add or update tests in the relevant package.
3. Run the package's checks and the root typecheck where practical.
4. Review `git diff` for accidental files, credentials, generated artifacts, and unrelated changes.
5. Open a pull request with a concise description and verification notes.

Do not commit `node_modules`, build output, local databases, API keys, `.env` files, or OS credential-store data. The repository `.gitignore` excludes common local and generated files; review it before adding new generated paths.
