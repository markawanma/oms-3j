# scripts/run-silver-price-guard.ps1
#
# ASCII ONLY (PowerShell 5.1 reads .ps1 as ANSI - see setup-silver-price-task.ps1).
#
# Watchdog the Scheduled Task calls (via `conhost.exe --headless`, so no console
# window pops up on the desktop). It runs run-silver-price.bat as a child and
# kills the WHOLE process tree if it is still running after $LimitMinutes.
#
# Why this exists (2026-12-09): the task's own ExecutionTimeLimit (10 min) only
# terminates the top process (cmd.exe). The node.exe + Playwright Chrome it
# started kept running as orphans - one fallback scrape hung from 01:28 to 09:00
# with a visible cmd window. taskkill /T kills node and chrome too.

param([int]$LimitMinutes = 15)

$repo = Split-Path -Parent $PSScriptRoot
$bat  = Join-Path $repo "scripts\run-silver-price.bat"
$log  = Join-Path $repo "logs\silver-price.log"

$p = Start-Process -FilePath "cmd.exe" -ArgumentList @("/d", "/c", "`"`"$bat`"`"") `
       -WorkingDirectory $repo -NoNewWindow -PassThru

if (-not $p.WaitForExit($LimitMinutes * 60 * 1000)) {
  & taskkill.exe /PID $p.Id /T /F | Out-Null
  Add-Content -Path $log -Value ("TIMEOUT after {0} min - killed process tree (guard) {1}" -f $LimitMinutes, (Get-Date -Format "yyyy-MM-dd HH:mm:ss"))
  exit 124
}
exit $p.ExitCode
