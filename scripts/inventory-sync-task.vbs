' Runs the website uploads once, with no window:
'   1. Inventory Auto Sync: the newest DIA & LGD STOCK SUMMARY report (only if it changed)
'   2. A/C Store Report sync: the figures of the ACC STORE REPORT day folders (only days that changed)
' Started by the morning AHK runs (DashBoard_Report.ahk, STEP 0) and, if it is enabled, by the
' Windows scheduled task "MSJPL Inventory Sync" (see install-inventory-sync-task.bat).
' Results of the last run: logs\inventory-sync.log and logs\acc-store-sync.log
Set fso = CreateObject("Scripting.FileSystemObject")
root = fso.GetParentFolderName(fso.GetParentFolderName(WScript.ScriptFullName))
If Not fso.FolderExists(root & "\logs") Then fso.CreateFolder(root & "\logs")
Set sh = CreateObject("WScript.Shell")
sh.CurrentDirectory = root
sh.Run "cmd /c node scripts\sync-inventory.mjs --once > logs\inventory-sync.log 2>&1", 0, True
sh.Run "cmd /c node scripts\sync-acc-store.mjs --once > logs\acc-store-sync.log 2>&1", 0, True
