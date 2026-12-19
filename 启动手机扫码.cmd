@echo off
setlocal
cd /d "%~dp0"
set "RUNTIME=node.exe"
where.exe node.exe >nul 2>&1
if errorlevel 1 (echo Install Node.js 20 or later. & exit /b 1)
"%RUNTIME%" launch.cjs --live --phone --open
if errorlevel 1 pause
endlocal
