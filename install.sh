#!/usr/bin/env bash
# Cài extension "CommonJS references" vào VS Code.
#   Từ máy đã clone repo:   ./install.sh
#   Máy mới, chưa clone:    curl -fsSL https://raw.githubusercontent.com/ha1hddk/vscode-cjs-references/main/install.sh | bash
set -euo pipefail
REPO_TARBALL="${CJS_REFS_TARBALL:-https://github.com/ha1hddk/vscode-cjs-references/archive/refs/heads/main.tar.gz}"
CODE_BIN="${CODE_BIN:-code}"

here="$(cd "$(dirname "${BASH_SOURCE[0]:-$0}")" 2>/dev/null && pwd || true)"
if [ -n "$here" ] && [ -f "$here/build.py" ]; then
  src="$here"
else
  [ -n "$REPO_TARBALL" ] || { echo "Chưa có địa chỉ repo: đặt CJS_REFS_TARBALL hoặc chạy ./install.sh trong repo đã clone." >&2; exit 1; }
  src="$(mktemp -d)"
  curl -fsSL "$REPO_TARBALL" | tar -xz -C "$src" --strip-components=1
fi

vsix="$(python3 "$src/build.py")"
"$CODE_BIN" --install-extension "$vsix" --force
echo "Đã cài. Trong VS Code chạy lệnh \"TypeScript: Restart TS Server\" (hoặc mở lại cửa sổ)."
