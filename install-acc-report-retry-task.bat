@echo off
REM One-time setup on the office PC: creates the Windows task "MSJPL Acc Report Retry". When this
REM user unlocks the PC, at log-on and every hour at :30 it makes any missing Store Operation report files
REM (yesterday and the 2 days before) with the Acc report program, which can't run while the PC is
REM locked. Does nothing when they are there. Remove it with:
REM   schtasks /Delete /TN "MSJPL Acc Report Retry" /F
cd /d "%~dp0"
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\install-acc-report-retry-task.ps1"
if errorlevel 1 echo Could not create the scheduled task.
pause
