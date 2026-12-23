' Runs one dashboard upload check with no window: uploads the newest file in excel\ to the
' website only if the website doesn't have it yet (a file still being written waits for the next
' check). Started every minute by the Windows scheduled task "MSJPL Dashboard Sync" (see
' install-dashboard-sync-task.bat), so the website gets a new dashboard within about a minute even
' if a later step of the automation run hangs or fails. Last check: logs\dashboard-sync.log
Set fso = CreateObject("Scripting.FileSystemObject")
root = fso.GetParentFolderName(fso.GetParentFolderName(WScript.ScriptFullName))
If Not fso.FolderExists(root & "\logs") Then fso.CreateFolder(root & "\logs")
Set sh = CreateObject("WScript.Shell")
sh.CurrentDirectory = root
sh.Run "cmd /c node scripts\sync-excel.mjs --once --if-changed > logs\dashboard-sync.log 2>&1", 0, True
