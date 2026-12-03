@echo off
chcp 65001 >nul
cd /d "%~dp0"
title 拆到天 · 设置仓库描述与标签

set "NODE="
where node >nul 2>nul && set "NODE=node"
if not defined NODE (
  if exist "C:\Users\mmm\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe" (
    set "NODE=C:\Users\mmm\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe"
  )
)
if not defined NODE (
  echo [错误] 找不到 node
  pause
  exit /b 1
)

echo ============================================
echo   给 bromack241-ctrl/split2day 设置 About
echo   描述 + 主页 + 12 个标签
echo ============================================
echo.
echo 需要一个 GitHub token（只在本机用，不会发到任何地方）：
echo   打开 https://github.com/settings/tokens
echo   - Tokens (classic) - Generate new token (classic)
echo   - 勾选 repo
echo   复制 ghp_ 开头那串，粘到下面
echo.
echo 设置完就可以立刻去同一页面 Delete 掉它。
echo.

set /p TOKEN=粘贴 token 后回车：

if "%TOKEN%"=="" (
  echo 没输入，退出。
  pause
  exit /b 1
)

"%NODE%" scripts\set-repo-meta.mjs "%TOKEN%"

echo.
echo 完成后建议：回到 https://github.com/settings/tokens 把这个 token 删掉。
pause