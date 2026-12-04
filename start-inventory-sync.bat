@echo off
REM Double-click to start Inventory Auto Sync. Leave this window open: whenever a new
REM "DIA & LGD STOCK SUMMARY" report appears in the Auto_Report folder, its totals are
REM uploaded to Supabase and the Vercel dashboard's Diamond & LGD Inventory page updates.
REM Run it on a PC that can open \\192.168.2.20 (the office network).
cd /d "%~dp0"
echo Starting Inventory Auto Sync... (keep this window open; press Ctrl+C to stop)
call npm run sync:inventory
pause
