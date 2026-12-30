@echo off
title HubDesk
cd /d "%~dp0"
where npm >nul 2>nul
if errorlevel 1 (
  echo Node.js is not installed on this PC.
  echo Install the free LTS version from https://nodejs.org then run this file again.
  pause
  exit /b 1
)
if not exist node_modules (
  echo First run: installing what HubDesk needs. This can take a minute...
  call npm install
  if errorlevel 1 (
    echo Install did not finish. Check your internet and run this file again.
    pause
    exit /b 1
  )
)
echo Starting HubDesk...
call npm start
if errorlevel 1 pause
