#!/bin/bash
# 安装 Refract 的本机连接程序：让浏览器插件能用你电脑上的 Claude、ChatGPT、Antigravity，以及备份到云盘文件夹。
#
#   curl -fsSL https://github.com/z3roll/refract/releases/latest/download/install.sh | bash
#   curl -fsSL https://github.com/z3roll/refract/releases/latest/download/install.sh | bash -s -- --uninstall
#
# 在哪个文件夹里运行都一样。只写你自己的用户目录，不需要管理员权限，不改终端配置：
#   ~/Library/Application Support/PaperTranslator      连接程序
#   各浏览器的 NativeMessagingHosts 文件夹              登记文件，只允许 Refract 这一个插件调用
# 电脑上没有可用的 Python 时，会下载一份独立的放进上面第一个文件夹，不影响系统。
#
# 全部步骤都在 main 里，最后一行才运行：下载断在半路时什么都不会发生。
set -euo pipefail
PATH="${PATH:-}:/usr/bin:/bin:/usr/sbin:/sbin" # 环境变量不全时也找得到系统自带的命令
export PYTHONDONTWRITEBYTECODE=1
STAGE="" # 临时文件夹，退出时清掉
trap 'if [ -n "$STAGE" ]; then rm -rf "$STAGE"; fi' EXIT

NAME="com.paper_translator.claude"
# 从 GitHub 下载的版本，和 Chrome 应用商店的版本
EXTENSION_IDS="odofkbbnlmnepghigndablmmoddblcef ldlnjccmiiadjoecjpkbinhbkjlkbdmo"
PYTHON_URL="https://github.com/astral-sh/python-build-standalone/releases/download/20261215/cpython-3.13.18%2B20261215"
PYTHON_SHA_arm64="d48c41b0e03bb060c3a87e18b00e4b1947671fb0286fa6c9066e1637f40c82c8"
PYTHON_SHA_x86_64="f42a1c210e73a27dcbecb5bafc0ef6733b5d9f2606c73fc714ecef3e3428cfc0"

say() { # 中文 英文
  case "${UI:-}" in zh*) echo "$1" ;; *) echo "$2" ;; esac
}
fail() {
  say "没有装成：$1" "Not installed: $2" >&2
  exit 1
}

# >>> files（发布时由 scripts/release.py 换成文件内容，这样只下载这一个文件就能装）
put_files() {
  local here
  here="$(cd "$(dirname "${BASH_SOURCE[0]:-$0}")" && pwd)"
  [ -f "$here/host.py" ] || fail "旁边没有 host.py，请用上面的一行命令安装" "host.py is missing; use the one-line command above"
  cat "$here/host.py" > "$1/host.py"
  cat "$here/setup.command" > "$1/setup.command"
}
# <<< files

# 能用的 Python 3.8 以上。/usr/bin/python3 在没装命令行工具时是个空壳，一运行就弹窗，要先避开
works() {
  [ -n "$1" ] && [ -x "$1" ] || return 1
  if [ "$1" = /usr/bin/python3 ]; then /usr/bin/xcode-select -p > /dev/null 2>&1 || return 1; fi
  "$1" -c 'import sys, ssl, json, threading; sys.exit(sys.version_info < (3, 8))' < /dev/null > /dev/null 2>&1
}

# 系统自带的 Python（命令行工具里的）放到最后才用：macOS 不许它读写云盘文件夹，也不会弹窗问，自动备份会一直失败
apple() {
  case "$1" in /usr/bin/* | /Library/Developer/* | /Applications/Xcode*) return 0 ;; esac
  return 1
}

find_python() {
  local py
  [ -n "${REFRACT_OWN_PYTHON:-}" ] && return 1 # 测试用：当作电脑上没有 Python
  for py in /opt/homebrew/bin/python3 /usr/local/bin/python3 /Library/Frameworks/Python.framework/Versions/Current/bin/python3; do
    if works "$py"; then echo "$py"; return 0; fi
  done
  # 别处的：虚拟环境可能哪天就删了，取它背后真正的那个
  py="$(command -v python3 || true)"
  if works "$py"; then
    py="$("$py" -c 'import os, sys; print(os.path.realpath(sys.executable))' < /dev/null)"
    if ! apple "$py" && works "$py"; then echo "$py"; return 0; fi
  fi
  return 1
}

WHY_ZH="" WHY_EN="" # 没下载成的原因
download_python() { # 放到哪。没成就返回 1
  local cpu sha file
  cpu="$(/usr/bin/uname -m)"
  # 在 Apple 芯片上用转译的终端时，uname 会说成 x86_64
  if [ "$(/usr/sbin/sysctl -n hw.optional.arm64 2> /dev/null || true)" = 1 ]; then cpu=arm64; fi
  case "$cpu" in
    arm64) sha="$PYTHON_SHA_arm64"; file="aarch64" ;;
    x86_64) sha="$PYTHON_SHA_x86_64"; file="x86_64" ;;
    *) WHY_ZH="不认识这台电脑的处理器 $cpu" WHY_EN="unknown processor $cpu"; return 1 ;;
  esac
  say "正在下载一份独立的 Python（约 23 MB）" "Downloading a private copy of Python (about 23 MB)"
  /usr/bin/curl -fL --retry 3 --connect-timeout 20 --progress-bar -o "$1/python.tar.gz" "$PYTHON_URL-$file-apple-darwin-install_only_stripped.tar.gz" < /dev/null \
    || { WHY_ZH="Python 没有下载下来，请检查网络后再运行一次" WHY_EN="couldn't download Python; check your connection and run this again"; return 1; }
  [ "$(/usr/bin/shasum -a 256 "$1/python.tar.gz" | /usr/bin/cut -d' ' -f1)" = "$sha" ] \
    || { WHY_ZH="下载的 Python 和预期的不一样，已经停下" WHY_EN="the downloaded Python doesn't match its checksum"; return 1; }
  /usr/bin/tar -xzf "$1/python.tar.gz" -C "$1"
  rm -f "$1/python.tar.gz"
  works "$1/python/bin/python3" || { WHY_ZH="下载的 Python 运行不了" WHY_EN="the downloaded Python doesn't run"; return 1; }
}

# 装了哪些 Chromium 浏览器就登记哪些；Chrome 总是登记
browsers() {
  local base="$HOME/Library/Application Support" dir
  if [ -n "${PT_BROWSER_DIR:-}" ]; then echo "$PT_BROWSER_DIR"; return; fi # 只登记指定的浏览器数据目录
  echo "$base/Google/Chrome"
  for dir in "Google/Chrome Beta" "Google/Chrome Dev" "Google/Chrome Canary" "Chromium" "Microsoft Edge" "BraveSoftware/Brave-Browser" "Arc/User Data" "Vivaldi"; do
    if [ -f "$base/$dir/Local State" ]; then echo "$base/$dir"; fi
  done
}

uninstall() {
  local dir
  while IFS= read -r dir; do rm -f "$dir/NativeMessagingHosts/${NAME:?}.json"; done < <(browsers)
  for dir in host.py run.sh claude-path.txt python-path.txt setup.command setup.txt; do rm -f "${TARGET:?}/$dir"; done
  if [ -d "${TARGET:?}/python" ]; then rm -rf "${TARGET:?}/python"; fi
  rmdir "${TARGET:?}" 2> /dev/null || true
  say "已卸载。文献库还在浏览器里，不受影响。" "Uninstalled. Your library stays in the browser."
}

main() {
  HOME="${HOME:-$(cd ~ && pwd)}"
  UI="${REFRACT_LANG:-$(/usr/bin/defaults read -g AppleLanguages 2> /dev/null | /usr/bin/sed -n '2s/[^A-Za-z]*\([A-Za-z]*\).*/\1/p' || true)}"
  TARGET="${HOME:?}/Library/Application Support/PaperTranslator"
  if [ "$(/usr/bin/uname)" != Darwin ]; then fail "连接程序目前只支持 macOS，其他系统请在设置里用 API key" "the connector only supports macOS; use an API key on other systems"; fi
  if [ "$(/usr/bin/id -u)" = 0 ]; then fail "请不要加 sudo，直接运行就行" "run this without sudo"; fi
  if [ "${1:-}" = --uninstall ]; then uninstall; return; fi

  # 先在临时文件夹里备齐，都好了再放过去：中途出错时，原来装好的还能用
  local new python dir claude
  new="$(/usr/bin/mktemp -d)"
  STAGE="$new"
  put_files "$new"
  if python="$(find_python)"; then
    :
  elif works "$TARGET/python/bin/python3"; then
    python="$TARGET/python/bin/python3"
  elif download_python "$new"; then
    python="$TARGET/python/bin/python3"
  elif works /usr/bin/python3; then
    rm -rf "${new:?}/python" "${new:?}/python.tar.gz"
    python=/usr/bin/python3
    say "$WHY_ZH。先用系统自带的 Python：翻译不受影响，但备份到云盘会被 macOS 拒绝。以后再运行一次这条命令就行" "$WHY_EN. Using the system Python for now: translation works, but macOS will block cloud backup. Run this command again later"
  else
    fail "$WHY_ZH" "$WHY_EN"
  fi

  mkdir -p "$TARGET"
  if [ -d "$new/python" ]; then
    if [ -d "${TARGET:?}/python" ]; then rm -rf "${TARGET:?}/python"; fi
    mv "$new/python" "$TARGET/python"
  fi
  printf '%s\n' "$python" > "$new/python-path.txt"
  # 浏览器启动它时几乎没有环境变量。装的时候用的 Python 以后可能被升级或删掉，所以每次按顺序找一个能用的
  cat > "$new/run.sh" <<'RUN'
#!/bin/bash
# 浏览器需要时运行这个文件，用完自己退出
cd "$(dirname "$0")" || exit 1
export PYTHONDONTWRITEBYTECODE=1
for py in "$(cat python-path.txt 2> /dev/null)" "$PWD/python/bin/python3" /opt/homebrew/bin/python3 /usr/local/bin/python3 /usr/bin/python3; do
  [ -x "$py" ] || continue
  if [ "$py" = /usr/bin/python3 ]; then /usr/bin/xcode-select -p > /dev/null 2>&1 || continue; fi
  "$py" -c 'import sys; sys.exit(sys.version_info < (3, 8))' < /dev/null > /dev/null 2>&1 && exec "$py" "$PWD/host.py"
done
exit 1
RUN
  chmod 700 "$new/run.sh" "$new/setup.command"
  # claude 如果装在不常见的位置，在这里记下来
  claude="$(command -v claude || true)"
  if [ -x "$claude" ]; then printf '%s' "$claude" > "$new/claude-path.txt"; fi
  for dir in "$new"/*; do if [ -f "$dir" ]; then mv -f "$dir" "$TARGET/"; fi; done

  while IFS= read -r dir; do
    mkdir -p "$dir/NativeMessagingHosts"
    "$python" - "$dir/NativeMessagingHosts/$NAME.json" "$NAME" "$TARGET/run.sh" "$EXTENSION_IDS" <<'PY'
import json, sys
path, name, run, ids = sys.argv[1:]
with open(path, "w", encoding="utf-8") as f:
    json.dump({"name": name, "description": "Refract connector for local Claude Code, Codex and Antigravity",
               "path": run, "type": "stdio", "allowed_origins": ["chrome-extension://%s/" % i for i in ids.split()]}, f, indent=2)
PY
  done < <(browsers)
  say "连接程序装好了。回到浏览器里的 Refract 设置页，那里会自动更新，这个窗口可以关掉。" "Connector installed. Go back to Refract's settings in your browser. It updates by itself, and you can close this window."
}

main "$@"
