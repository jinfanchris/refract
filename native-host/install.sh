#!/bin/bash
# 把本机连接程序（Claude、ChatGPT、Antigravity）登记给 Chrome。只写当前用户的目录，不需要 sudo。
#   ./install.sh              安装
#   ./install.sh --uninstall  卸载
set -euo pipefail

NAME="com.paper_translator.claude"
EXTENSION_ID="odofkbbnlmnepghigndablmmoddblcef"
HERE="$(cd "$(dirname "$0")" && pwd)"
TARGET="${HOME:?}/Library/Application Support/PaperTranslator"
# PT_BROWSER_DIR 用来指定其他 Chromium 浏览器的数据目录。
HOSTS="${PT_BROWSER_DIR:-${HOME:?}/Library/Application Support/Google/Chrome}/NativeMessagingHosts"

if [[ "$(uname)" != "Darwin" ]]; then
  echo "这个安装脚本只支持 macOS。" >&2
  exit 1
fi

if [[ "${1:-}" == "--uninstall" ]]; then
  rm -f "${HOSTS:?}/${NAME:?}.json"
  rm -f "${TARGET:?}/host.py" "${TARGET:?}/run.sh" "${TARGET:?}/claude-path.txt" "${TARGET:?}/setup.command" "${TARGET:?}/setup.txt"
  rmdir "${TARGET:?}" 2>/dev/null || true
  echo "已卸载。"
  exit 0
fi

PYTHON="$(command -v python3 || true)"
if [[ -z "$PYTHON" ]] || ! "$PYTHON" -c 'import sys; sys.exit(sys.version_info < (3, 8))' 2>/dev/null; then
  echo "需要 Python 3.8 以上。可以先运行：xcode-select --install" >&2
  exit 1
fi

mkdir -p "$TARGET" "$HOSTS"
cp "$HERE/host.py" "$TARGET/host.py"
# 设置页的“打开终端安装 / 登录”用的脚本。用 cat 新建一份，不带下载文件的隔离标记，终端才肯打开。
rm -f "${TARGET:?}/setup.command"
cat "$HERE/setup.command" > "$TARGET/setup.command"
chmod 700 "$TARGET/setup.command"
# Chrome 启动它时 PATH 几乎是空的，所以写死 Python 的完整路径。
printf '#!/bin/bash\nexec %q "$(dirname "$0")/host.py"\n' "$PYTHON" > "$TARGET/run.sh"
chmod 700 "$TARGET/run.sh"

# claude 如果装在不常见的位置，在这里记下来。
CLAUDE="$(command -v claude || true)"
if [[ -n "$CLAUDE" ]]; then
  printf '%s' "$CLAUDE" > "$TARGET/claude-path.txt"
fi

"$PYTHON" - "$HOSTS/$NAME.json" "$NAME" "$TARGET/run.sh" "$EXTENSION_ID" <<'PY'
import json, sys
path, name, run, ext = sys.argv[1:]
with open(path, "w", encoding="utf-8") as f:
    json.dump({"name": name, "description": "Paper translator bridge to local Claude Code, Codex and Antigravity",
               "path": run, "type": "stdio", "allowed_origins": ["chrome-extension://%s/" % ext]}, f, indent=2)
PY

echo "连接程序装好了。"
