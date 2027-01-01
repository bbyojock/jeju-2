@echo off
setlocal
cd /d "%~dp0"
where node.exe >nul 2>&1
if errorlevel 1 (
 echo Install Node.js 22 or newer from https://nodejs.org/ then run START-JEJU again.
 pause
 exit /b 1
)
if not exist node_modules\ws\package.json (
 call npm ci --omit=dev
 if errorlevel 1 (
  pause
  exit /b 1
 )
)
set PORT=3000
echo Keep this window open. Open http://localhost:3000 when JEJU is ready.
start "" /b powershell.exe -NoProfile -Command "for ($n=0; $n -lt 60; $n++){try{if((Invoke-WebRequest -UseBasicParsing -TimeoutSec 2 'http://localhost:3000/catalog.js').StatusCode -eq 200){Start-Process 'http://localhost:3000';break}}catch{}; Start-Sleep -Seconds 1}"
node server.js
if errorlevel 1 pause
