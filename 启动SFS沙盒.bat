@echo off
chcp 65001 >nul
cd /d "%~dp0train-alert\sfs"
node start-1102.cjs %*
if errorlevel 1 pause
