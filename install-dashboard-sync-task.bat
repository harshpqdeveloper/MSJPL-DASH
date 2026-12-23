@echo off
REM One-time setup on the office PC: creates the Windows scheduled task "MSJPL Dashboard Sync".
REM Every minute (while this Windows user is signed in, also when the PC is locked) it uploads the
REM newest dashboard file in excel\ to the website if the website doesn't have it yet, so the
REM website updates even when a later step of the JemmySoft automation run hangs or fails.
REM No window opens and nothing needs to stay running. Last check: logs\dashboard-sync.log
REM Remove it later with:  schtasks /Delete /TN "MSJPL Dashboard Sync" /F
cd /d "%~dp0"
schtasks /Create /F /TN "MSJPL Dashboard Sync" /SC MINUTE /MO 1 /TR "wscript.exe \"%~dp0scripts\dashboard-sync-task.vbs\""
if errorlevel 1 (
  echo Could not create the scheduled task.
) else (
  schtasks /Run /TN "MSJPL Dashboard Sync" >nul
  echo Done. A new dashboard file now reaches the website within about a minute.
)
pause
