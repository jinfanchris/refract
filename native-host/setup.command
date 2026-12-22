#!/bin/bash
# 点设置页的“打开终端安装 / 登录”时，连接程序用“终端”打开这个文件。
# 要做什么写在旁边的 setup.txt 里：第一行 claude|codex|agy，第二行 install|login，第三行是已经找到的程序位置（没有就空着）。
# 只会运行下面这几条官方文档给出的命令。
{ IFS= read -r provider; IFS= read -r action; IFS= read -r app; } < "$(dirname "$0")/setup.txt"
export PATH="$HOME/.local/bin:/opt/homebrew/bin:/usr/local/bin:$PATH"

case "$provider" in
  claude) name="Claude Code";       login=(auth login) ;;
  codex)  name="ChatGPT 的 Codex";  login=(login) ;;
  agy)    name="Antigravity 命令行"; login=(login) ;;
  *) echo "不认识的程序"; exit 1 ;;
esac

clear
if [ "$action" = install ] && [ -z "$app" ]; then
  echo "正在安装官方的 $name"
  echo
  case "$provider" in
    claude) curl -fsSL https://claude.ai/install.sh | bash ;;
    codex)  curl -fsSL https://chatgpt.com/codex/install.sh | sh ;;
    agy)    curl -fsSL https://antigravity.google/cli/install.sh | bash ;;
  esac
  hash -r
  if ! command -v "$provider" > /dev/null; then
    echo
    echo "安装没有成功，请看上面的提示。可以回到设置页再试一次。"
    exit 1
  fi
  echo
fi

echo "接下来登录 $name，会打开浏览器，请用你自己的账号登录。"
echo
if "${app:-$provider}" "${login[@]}"; then
  echo
  echo "登录好了。可以关掉这个窗口，回到插件的设置页，那里会自动更新。"
else
  echo
  echo "还没有登录成功。可以回到设置页再点一次“打开终端登录”。"
fi
