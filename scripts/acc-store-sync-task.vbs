' Runs one A/C Store Report sync check with no window. Started every minute by the Windows
' scheduled task "MSJPL ACC Store Sync" (see install-acc-store-sync-task.bat). Uploads a new or
' changed ACC STORE REPORT day folder to the website; does nothing when nothing changed.
' Last check: logs\acc-store-sync.log; every upload: logs\acc-store-uploads.log
Set fso = CreateObject("Scripting.FileSystemObject")
root = fso.GetParentFolderName(fso.GetParentFolderName(WScript.ScriptFullName))
If Not fso.FolderExists(root & "\logs") Then fso.CreateFolder(root & "\logs")
Set sh = CreateObject("WScript.Shell")
sh.CurrentDirectory = root
sh.Run "cmd /c node scripts\sync-acc-store.mjs --once > logs\acc-store-sync.log 2>&1", 0, True
