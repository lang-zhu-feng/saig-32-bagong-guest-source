@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"
set "RUNTIME=node.exe"
where.exe node.exe >nul 2>&1
if errorlevel 1 (echo Install Node.js 20 or later. & exit /b 1)
"%RUNTIME%" "运行日志.cjs"
if errorlevel 1 pause
endlocal
