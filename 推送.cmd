@echo off
chcp 65001 >nul
cd /d "%~dp0"
title 拆到天 · 推送到 GitHub

echo ============================================
echo   推送到 github.com/bromack241-ctrl/split2day
echo   走 SSH（443 端口），不需要 token
echo ============================================
echo.
echo 前提（两件，都只做一次）：
echo   1) 公钥已加到 GitHub：Settings - SSH and GPG keys - New SSH key
echo   2) 已建好空仓库 split2day（不要勾 README / .gitignore / license）
echo.
pause

echo.
echo [1/2] 测试 SSH 认证...
ssh -T git@github.com
echo.
echo [2/2] 推送...
git push -u origin main

if errorlevel 1 (
  echo.
  echo ---- 失败了，对照这三条 ----
  echo  Permission denied (publickey)  -^> 公钥没加，或加错了账号
  echo  Repository not found           -^> 仓库还没建
  echo  Connection timed out           -^> VPN 没开
) else (
  echo.
  echo 成功。接着 Settings - Pages - Source 选 GitHub Actions。
  echo 两分钟后： https://bromack241-ctrl.github.io/split2day/
)
echo.
pause
