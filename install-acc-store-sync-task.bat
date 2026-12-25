@echo off
REM One-time setup on the office PC: creates the Windows scheduled task "MSJPL ACC Store Sync".
REM Every minute (while this Windows user is signed in, also when the PC is locked) it checks the
REM ACC STORE REPORT folder and uploads a new or changed day to the website. No window opens and
REM nothing needs to stay running. Last check: logs\acc-store-sync.log
REM Every upload: logs\acc-store-uploads.log
REM Remove it later with:  schtasks /Delete /TN "MSJPL ACC Store Sync" /F
cd /d "%~dp0"
schtasks /Create /F /TN "MSJPL ACC Store Sync" /SC MINUTE /MO 1 /TR "wscript.exe \"%~dp0scripts\acc-store-sync-task.vbs\""
if errorlevel 1 (
  echo Could not create the scheduled task.
) else (
  schtasks /Run /TN "MSJPL ACC Store Sync" >nul
  echo Done. A new Store Operation report folder now reaches the website within about a minute.
)
pause
