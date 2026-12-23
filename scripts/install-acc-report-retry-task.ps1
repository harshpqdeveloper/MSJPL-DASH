# Creates/updates the Windows task "MSJPL Acc Report Retry" (run by install-acc-report-retry-task.bat).
# Triggers: when this user unlocks the PC, at log-on, and every hour at :30. Runs only while this
# user is signed in (the Acc report program needs the desktop), one copy at a time, max 30 minutes.
$ErrorActionPreference = "Stop"
$vbs = Join-Path $PSScriptRoot "acc-report-retry-task.vbs"
$user = "$env:USERDOMAIN\$env:USERNAME"
$action = New-ScheduledTaskAction -Execute "wscript.exe" -Argument "`"$vbs`""
$cls = Get-CimClass -Namespace root/Microsoft/Windows/TaskScheduler -ClassName MSFT_TaskSessionStateChangeTrigger
$unlock = New-CimInstance -CimClass $cls -ClientOnly -Property @{ StateChange = 8; UserId = $user; Enabled = $true }
$logon = New-ScheduledTaskTrigger -AtLogOn -User $user
$hourly = New-ScheduledTaskTrigger -Once -At ((Get-Date).Date.AddMinutes(30)) -RepetitionInterval (New-TimeSpan -Hours 1) -RepetitionDuration (New-TimeSpan -Days 3650)
$principal = New-ScheduledTaskPrincipal -UserId $user -LogonType Interactive -RunLevel Limited
$settings = New-ScheduledTaskSettingsSet -MultipleInstances IgnoreNew -ExecutionTimeLimit (New-TimeSpan -Minutes 30) -StartWhenAvailable -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries
Register-ScheduledTask -TaskName "MSJPL Acc Report Retry" -Action $action -Trigger @($unlock, $logon, $hourly) -Principal $principal -Settings $settings -Force | Out-Null
Write-Output "Task MSJPL Acc Report Retry is set (unlock, log-on, every hour at :30)."
