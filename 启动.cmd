@echo off
setlocal
cd /d "%~dp0"
echo Guest: http://127.0.0.1:18733/
echo Staff: http://127.0.0.1:18733/staff
node server.cjs --live
if errorlevel 1 pause
