' Runs one Parent Wise sync check with no window. Started every minute by the Windows scheduled
' task "MSJPL Parent Wise Sync" (see install-parent-wise-sync-task.bat). Uploads a new or changed
' daily Parent Wise report (its Summary figures) to the website; does nothing when nothing changed.
' Last check: logs\parent-wise-sync.log; every upload: logs\parent-wise-uploads.log
Set fso = CreateObject("Scripting.FileSystemObject")
root = fso.GetParentFolderName(fso.GetParentFolderName(WScript.ScriptFullName))
If Not fso.FolderExists(root & "\logs") Then fso.CreateFolder(root & "\logs")
Set sh = CreateObject("WScript.Shell")
sh.CurrentDirectory = root
sh.Run "cmd /c node scripts\sync-parent-wise.mjs --once > logs\parent-wise-sync.log 2>&1", 0, True
