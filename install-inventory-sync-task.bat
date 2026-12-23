@echo off
REM One-time setup on the office PC: creates the Windows scheduled task "MSJPL Inventory Sync".
REM Every minute (while this Windows user is signed in, also when the PC is locked) it checks the
REM Auto_Report folder and, as soon as a new or re-saved DIA & LGD STOCK SUMMARY report is there,
REM uploads it to the website. A check with nothing new only lists the folder (about 1 second).
REM No window opens and nothing needs to stay running. Last check: logs\inventory-sync.log
REM Remove it later with:  schtasks /Delete /TN "MSJPL Inventory Sync" /F
cd /d "%~dp0"
schtasks /Create /F /TN "MSJPL Inventory Sync" /SC MINUTE /MO 1 /TR "wscript.exe \"%~dp0scripts\inventory-sync-task.vbs\""
if errorlevel 1 (
  echo Could not create the scheduled task.
) else (
  schtasks /Run /TN "MSJPL Inventory Sync" >nul
  echo Done. A new inventory report now reaches the website within about a minute.
)
pause
