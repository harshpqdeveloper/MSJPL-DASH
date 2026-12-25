' Makes missing Store Operation report files (scripts\run-acc-report.mjs) with no console window; the
' Acc.exe and Excel windows it drives do show for about a minute. Started by the Windows task
' "MSJPL Acc Report Retry" when the PC is unlocked, at log-on and every hour at :30 (see
' install-acc-report-retry-task.bat). Does nothing when the reports
' are there, the PC is locked or the JemmySoft automation is running.
' Last run: logs\acc-report-retry.log; history: logs\acc-report-run.log
Set fso = CreateObject("Scripting.FileSystemObject")
root = fso.GetParentFolderName(fso.GetParentFolderName(WScript.ScriptFullName))
If Not fso.FolderExists(root & "\logs") Then fso.CreateFolder(root & "\logs")
Set sh = CreateObject("WScript.Shell")
sh.CurrentDirectory = root
sh.Run "cmd /c node scripts\run-acc-report.mjs --from-task > logs\acc-report-retry.log 2>&1", 0, True
