@echo off
REM One-time setup on the office PC: creates the Windows scheduled task "MSJPL Parent Wise Sync".
REM Every minute (while this Windows user is signed in, also when the PC is locked) it checks the
REM Inventory_Parent_Wise report folder and uploads a new or changed daily report to the website.
REM No window opens and nothing needs to stay running. Last check: logs\parent-wise-sync.log
REM Every upload: logs\parent-wise-uploads.log
REM Remove it later with:  schtasks /Delete /TN "MSJPL Parent Wise Sync" /F
cd /d "%~dp0"
schtasks /Create /F /TN "MSJPL Parent Wise Sync" /SC MINUTE /MO 1 /TR "wscript.exe \"%~dp0scripts\parent-wise-sync-task.vbs\""
if errorlevel 1 (
  echo Could not create the scheduled task.
) else (
  schtasks /Run /TN "MSJPL Parent Wise Sync" >nul
  echo Done. A new Parent Wise report now reaches the website within about a minute.
)
pause
