# Install Piersalle Code

## Supported platforms

The source installer supports Linux and macOS. Windows users can use WSL2.
The desktop runtime may require OS libraries for Electron and native modules;
the installer installs JavaScript workspace dependencies but does not use
`sudo` or silently change system packages.

## One-command installation

From a terminal:

```sh
curl -fsSL https://raw.githubusercontent.com/piersalledev1-blip/P-Code/piersalle-code/install-piersalle-code.sh | bash
```

The installer:

1. Clones or safely updates the Piersalle Code repository.
2. Installs the exact Bun version declared by the project when necessary.
3. Installs all monorepo dependencies from the frozen lockfile.
4. Runs a CLI startup/help smoke check.
5. Confirms the Laya tool is present and registered in the built-in tool registry.
6. Creates `piersalle-code` and `piersalle-code-desktop` launchers in `~/.local/bin`.

If `~/.local/bin` is not on `PATH`, add this to your shell profile:

```sh
export PATH="$HOME/.local/bin:$PATH"
```

Then run:

```sh
piersalle-code --help
```

To launch the desktop development runtime:

```sh
piersalle-code-desktop
```

## Install from an existing checkout

```sh
./install-piersalle-code.sh --source-dir "$PWD"
```

The installer never overwrites a dirty existing checkout. It does not import
OpenCode credentials, create API keys, or write secrets into the repository.

## Laya and Hypr

Laya is part of the application source, registered as a built-in tool, and is
included automatically with the installation. Laya uses the existing native
agent/subagent runtime and persisted orchestration state.

Hypr is intentionally not guessed or replaced with Hyprland. The Hypr framework
name, official project/documentation, and supported integration interface must
be identified before the installer can safely install and configure it.
