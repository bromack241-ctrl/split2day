@echo off
chcp 65001 >nul
cd /d "%~dp0"
title 拆到天 · 启动

echo ============================================
echo   拆到天 split2day
echo   后端 + 公网隧道
echo ============================================
echo.

rem ── 找 node：先用 PATH 里的，找不到就用 DSH 自带的 ──
set "NODE="
where node >nul 2>nul && set "NODE=node"
if not defined NODE (
  if exist "C:\Users\mmm\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe" (
    set "NODE=C:\Users\mmm\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe"
  )
)
if not defined NODE (
  echo [错误] 找不到 node，请先安装 Node.js 18+
  pause
  exit /b 1
)

if not exist "dist\index.html" (
  echo [1/3] 第一次运行，正在构建前端...
  call npm run build || goto :fail
)

echo [2/3] 启动后端（本机 http://127.0.0.1:8787）...
start "拆到天 后端" "%NODE%" server\index.mjs
timeout /t 2 >nul

echo [3/3] 启动公网隧道...
echo.
echo   等下面出现 https://xxx.trycloudflare.com 这个地址，
echo   手机用什么网都能打开它。
echo   这个窗口不要关，关了隧道就断了。
echo.
if not exist "tools\cloudflared.exe" (
  echo [错误] 找不到 tools\cloudflared.exe
  pause
  exit /b 1
)
tools\cloudflared.exe tunnel --url http://127.0.0.1:8787 --no-autoupdate

goto :eof

:fail
echo.
echo 构建失败，检查上面的报错。
pause