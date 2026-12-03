@echo off
chcp 65001 >nul
cd /d "%~dp0"
title 拆到天 · 推送到 GitHub

echo ============================================
echo   推送到 https://github.com/bromack241-ctrl/split2day
echo ============================================
echo.
echo 前提：
echo   1) 你已经在 GitHub 上建好空仓库 split2day（不要勾 README / .gitignore）
echo   2) 浏览器里已经登录 bromack241-ctrl
echo.
pause

git push -u origin main

if errorlevel 1 (
  echo.
  echo --------------------------------------------
  echo 推送失败。常见原因：
  echo.
  echo  A. 仓库还没建  -^> 去 https://github.com/new 建一个叫 split2day 的空仓库
  echo  B. 没登录 GitHub -^> 会弹浏览器授权窗口，点 Authorize
  echo  C. 账号密码方式已停用 -^> 要改用 Personal Access Token：
  echo       头像 - Settings - Developer settings
  echo       - Personal access tokens - Tokens (classic)
  echo       - Generate new token (classic)，勾选 repo
  echo     然后推送时：
  echo       Username: bromack241-ctrl
  echo       Password: 粘贴那串 token（不是登录密码）
  echo --------------------------------------------
) else (
  echo.
  echo 推送成功。
  echo 接着去 仓库 Settings - Pages - Source 选 GitHub Actions，
  echo 两分钟后地址是 https://bromack241-ctrl.github.io/split2day/
)
echo.
pause