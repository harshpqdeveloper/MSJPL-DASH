' Runs one Inventory Auto Sync check with no window. Started every 10 minutes by the
' Windows scheduled task "MSJPL Inventory Sync" (see install-inventory-sync-task.bat).
' Uploads the newest DIA & LGD STOCK SUMMARY report to the website only if it changed.
' Result of the last check: logs\inventory-sync.log
Set fso = CreateObject("Scripting.FileSystemObject")
root = fso.GetParentFolderName(fso.GetParentFolderName(WScript.ScriptFullName))
If Not fso.FolderExists(root & "\logs") Then fso.CreateFolder(root & "\logs")
Set sh = CreateObject("WScript.Shell")
sh.CurrentDirectory = root
sh.Run "cmd /c node scripts\sync-inventory.mjs --once > logs\inventory-sync.log 2>&1", 0, True
