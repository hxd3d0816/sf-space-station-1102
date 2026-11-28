@echo off
chcp 65001 >nul
cd /d "%~dp0"
node 手机联机.cjs
if errorlevel 1 (
  echo 请确认已安装 Node.js，并检查上方错误信息。
  pause
)
