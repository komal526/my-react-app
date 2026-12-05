@echo off
REM Crecapo app - double-click to open (WhatsApp inside Crecapo)
cd /d "%~dp0"
set ELECTRON_RUN_AS_NODE=
if not exist "node_modules\electron\dist\electron.exe" (
  echo First time only: installing, please wait 1-2 minutes...
  call npm install
)
start "" "node_modules\electron\dist\electron.exe" .
