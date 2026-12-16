#!/usr/bin/env bash
set -Eeuo pipefail

APP_NAME="Piersalle Code"
REPOSITORY="https://github.com/piersalledev1-blip/P-Code.git"
BRANCH="piersalle-code"
INSTALL_ROOT="${PIERSALLE_CODE_HOME:-${XDG_DATA_HOME:-$HOME/.local/share}/piersalle-code}"
BIN_DIR="${PIERSALLE_CODE_BIN_DIR:-$HOME/.local/bin}"
SOURCE_DIR=""

usage() {
  cat <<'USAGE'
Piersalle Code installer

Usage:
  ./install-piersalle-code.sh [options]

Options:
  --source-dir PATH   Install from an existing source checkout (no clone/pull)
  --branch NAME       Git branch to install (default: piersalle-code)
  --install-dir PATH  Application data/source directory
  -h, --help          Show this help

The installer checks for Git and curl, installs the pinned Bun version when
needed, installs the complete monorepo dependency tree, verifies the CLI,
and creates `piersalle-code` and `piersalle-code-desktop` launchers.

It does not install system packages with sudo, import credentials, or change
provider API keys. Desktop runtime prerequisites may vary by Linux distro.
USAGE
}

while (($#)); do
  case "$1" in
    --source-dir) SOURCE_DIR="${2:?Missing path after --source-dir}"; shift 2 ;;
    --branch) BRANCH="${2:?Missing branch after --branch}"; shift 2 ;;
    --install-dir) INSTALL_ROOT="${2:?Missing path after --install-dir}"; shift 2 ;;
    -h|--help) usage; exit 0 ;;
    *) echo "Unknown option: $1" >&2; usage >&2; exit 2 ;;
  esac
done

fail() { echo "[Piersalle Code] ERROR: $*" >&2; exit 1; }
info() { printf '\n[Piersalle Code] %s\n' "$*"; }

case "$(uname -s)" in
  Linux|Darwin) ;;
  *) fail "This installer currently supports Linux and macOS. Windows users should use WSL2." ;;
esac

command -v git >/dev/null 2>&1 || fail "Git is required. Install Git, then rerun this installer."
command -v curl >/dev/null 2>&1 || fail "curl is required. Install curl, then rerun this installer."

if [[ -z "$SOURCE_DIR" ]]; then
  SOURCE_DIR="$INSTALL_ROOT/source"
  mkdir -p "$(dirname "$SOURCE_DIR")"
  if [[ -d "$SOURCE_DIR/.git" ]]; then
    if [[ -n "$(git -C "$SOURCE_DIR" status --porcelain)" ]]; then
      fail "Existing source checkout has local changes: $SOURCE_DIR. Back it up or clean it before updating."
    fi
    info "Updating source checkout ($BRANCH)"
    git -C "$SOURCE_DIR" fetch origin "$BRANCH"
    git -C "$SOURCE_DIR" checkout "$BRANCH"
    git -C "$SOURCE_DIR" pull --ff-only origin "$BRANCH"
  elif [[ -e "$SOURCE_DIR" ]]; then
    fail "Install source path exists but is not a Git checkout: $SOURCE_DIR"
  else
    info "Downloading Piersalle Code source"
    git clone --depth 1 --branch "$BRANCH" "$REPOSITORY" "$SOURCE_DIR"
  fi
else
  SOURCE_DIR="$(cd "$SOURCE_DIR" && pwd)"
fi

[[ -f "$SOURCE_DIR/package.json" && -f "$SOURCE_DIR/bun.lock" ]] || fail "Source directory is not a Piersalle Code monorepo: $SOURCE_DIR"

PACKAGE_MANAGER="$(node -e 'const p=require(process.argv[1]); console.log(p.packageManager || "bun@1.4.4")' "$SOURCE_DIR/package.json" 2>/dev/null || echo bun@1.4.4)"
BUN_VERSION="${PACKAGE_MANAGER#bun@}"

if ! command -v bun >/dev/null 2>&1 || [[ "$(bun --version 2>/dev/null || true)" != "$BUN_VERSION" ]]; then
  info "Installing the project's pinned Bun runtime ($BUN_VERSION)"
  curl -fsSL https://bun.sh/install | bash -s "bun-v$BUN_VERSION"
  export BUN_INSTALL="${BUN_INSTALL:-$HOME/.bun}"
  export PATH="$BUN_INSTALL/bin:$PATH"
fi
command -v bun >/dev/null 2>&1 || fail "Bun installation did not produce a working bun executable."
[[ "$(bun --version)" == "$BUN_VERSION" ]] || fail "Expected Bun $BUN_VERSION, found $(bun --version)."

info "Installing all workspace dependencies (this can take several minutes)"
(cd "$SOURCE_DIR" && bun install --frozen-lockfile)

info "Checking the Piersalle CLI and built-in Laya tool"
(cd "$SOURCE_DIR" && bun run --cwd packages/cli src/index.ts --help >/dev/null)
grep -q 'piersalle.tool.laya' "$SOURCE_DIR/packages/core/src/tool/plugin/laya.ts" || fail "Laya tool implementation is missing."
grep -q 'LayaTool' "$SOURCE_DIR/packages/core/src/plugin/internal.ts" || fail "Laya is not registered in the internal tool registry."

mkdir -p "$BIN_DIR"
cat > "$BIN_DIR/piersalle-code" <<LAUNCHER
#!/usr/bin/env bash
set -e
SOURCE_DIR="$SOURCE_DIR"
BUN_BIN="$(command -v bun)"
exec "\$BUN_BIN" run --cwd "\$SOURCE_DIR/packages/cli" src/index.ts "\$@"
LAUNCHER
chmod 755 "$BIN_DIR/piersalle-code"

cat > "$BIN_DIR/piersalle-code-desktop" <<LAUNCHER
#!/usr/bin/env bash
set -e
SOURCE_DIR="$SOURCE_DIR"
BUN_BIN="$(command -v bun)"
exec "\$BUN_BIN" run --cwd "\$SOURCE_DIR" dev:desktop "\$@"
LAUNCHER
chmod 755 "$BIN_DIR/piersalle-code-desktop"

if [[ ":$PATH:" != *":$BIN_DIR:"* ]]; then
  info "$BIN_DIR is not currently on PATH. Add this line to your shell profile:"
  printf '  export PATH="%s:$PATH"\n' "$BIN_DIR"
fi

info "Installation completed"
printf 'Source:  %s\n' "$SOURCE_DIR"
printf 'CLI:     %s/piersalle-code\n' "$BIN_DIR"
printf 'Desktop: %s/piersalle-code-desktop\n' "$BIN_DIR"
printf '\nRun `piersalle-code --help` to start using the CLI.\n'
printf 'Run `piersalle-code-desktop` to launch the desktop development runtime.\n'
printf 'Laya: installed and registered as a built-in orchestration tool.\n'
printf 'Hypr: not installed; its exact framework identity/integration interface must be confirmed before wiring it in.\n'
