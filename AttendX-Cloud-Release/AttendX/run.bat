@echo off
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js is required. Install the LTS version from https://nodejs.org/
  pause
  exit /b 1
)
start "AttendX server" cmd /k node server.js
timeout /t 2 >nul
start http://localhost:4173
