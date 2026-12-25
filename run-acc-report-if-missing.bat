@echo off
REM Makes the Store Operation report files only if they are missing (yesterday and the 2 days before).
REM Used by the JemmySoft automation as its LAST program (Wait = on) instead of starting
REM Acc_Report_Automation.exe directly: that program waits for Enter when it fails (e.g. while the
REM PC is locked), which held every night run for 30 minutes. This never waits: PC locked = skipped
REM at once (exit 0) and the task "MSJPL Acc Report Retry" makes the reports after unlock.
REM History: logs\acc-report-run.log
cd /d "%~dp0"
node scripts\run-acc-report.mjs
exit /b %errorlevel%
