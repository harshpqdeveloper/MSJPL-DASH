@echo off
REM One-time setup on the office PC: creates the Windows scheduled task "MSJPL Inventory Sync".
REM Every 10 minutes (while this Windows user is signed in) it checks the Auto_Report folder and,
REM when a new DIA & LGD STOCK SUMMARY report has appeared, uploads it to the website.
REM No window opens and nothing needs to stay running. Last result: logs\inventory-sync.log
REM Remove it later with:  schtasks /Delete /TN "MSJPL Inventory Sync" /F
cd /d "%~dp0"
schtasks /Create /F /TN "MSJPL Inventory Sync" /SC MINUTE /MO 10 /TR "wscript.exe \"%~dp0scripts\inventory-sync-task.vbs\""
if errorlevel 1 (
  echo Could not create the scheduled task.
) else (
  schtasks /Run /TN "MSJPL Inventory Sync" >nul
  echo Done. The website now updates by itself within 10 minutes of each new report.
)
pause
