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
  REM A run that hangs is stopped after 10 minutes (instead of blocking the task for 72 hours), and a
  REM run missed while the PC was asleep or off starts as soon as it can.
  powershell -NoProfile -Command "$s = (Get-ScheduledTask -TaskName 'MSJPL Parent Wise Sync').Settings; $s.ExecutionTimeLimit = 'PT10M'; $s.StartWhenAvailable = $true; $s.DisallowStartIfOnBatteries = $false; $s.StopIfGoingOnBatteries = $false; Set-ScheduledTask -TaskName 'MSJPL Parent Wise Sync' -Settings $s | Out-Null"
  schtasks /Run /TN "MSJPL Parent Wise Sync" >nul
  echo Done. A new Parent Wise report now reaches the website within about a minute.
)
pause
