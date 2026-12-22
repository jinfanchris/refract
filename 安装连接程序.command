#!/bin/bash
# 在访达里双击就能安装。做的事和 native-host/install.sh 一样
cd "$(dirname "$0")" && ./native-host/install.sh
echo
echo "可以关掉这个窗口，回到插件的设置页，那里会自动更新。"
