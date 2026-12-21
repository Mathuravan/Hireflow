<#
 One-command Release 1.0 gate. Run from anywhere, with Docker running:
   powershell -ExecutionPolicy Bypass -File scripts\release-gate.ps1
 Options: -SkipE2E (skip the API end-to-end suite)   -SkipBackup (skip backup and restore drill)

 Runs, in order: verify.ps1 (typechecks, tests, builds, health, demo logins), check-headers.ps1, api-e2e.ps1,
 npm audit on both apps (informational: REVIEW, not FAIL), backup-db.ps1, then restore-check.ps1 (restores into a
 scratch database, never the live one). Prompts for the DEMO password with hidden input; it is held only in this
 process and cleared afterwards, never printed or written. Writes docs\qa\release-gate-<timestamp>.md.
 Side effects: the e2e suite creates its own QA users and organizations (named with a run number); the backup writes
 a file into backups\ (git-ignored; it contains personal data, keep it private).
#>
param([switch]$SkipE2E, [switch]$SkipBackup)

$root = Split-Path -Parent $PSScriptRoot
$ps = if (Get-Command pwsh -ErrorAction SilentlyContinue) { 'pwsh' } else { 'powershell' }
$results = New-Object System.Collections.Generic.List[object]

function Gate([string]$name, [scriptblock]$body) {
  Write-Host "`n##### $name #####" -ForegroundColor Cyan
  $code = 1
  try { & $body; $code = $LASTEXITCODE } catch { Write-Host $_ -ForegroundColor Red }
  $results.Add([pscustomobject]@{ Result = $(if ($code -eq 0) { 'PASS' } else { 'FAIL' }); Gate = $name })
}

$passwordSetHere = $false
if (-not $env:HF_DEMO_PASSWORD) {
  $secure = Read-Host 'Demo account password (hidden input)' -AsSecureString
  $env:HF_DEMO_PASSWORD = [System.Net.NetworkCredential]::new('', $secure).Password
  $passwordSetHere = $true
}
if (-not $env:HF_DEMO_EMAILS) { $env:HF_DEMO_EMAILS = 'candidate@demo.test,recruiter@acme.test,admin@acme.test,recruiter@globex.test' }

try {
  Gate 'verify.ps1: typechecks, tests, builds, health, demo logins' { & $ps -NoProfile -ExecutionPolicy Bypass -File (Join-Path $root 'scripts\verify.ps1') }
  Gate 'check-headers.ps1: security headers on API and web' { & $ps -NoProfile -ExecutionPolicy Bypass -File (Join-Path $root 'scripts\check-headers.ps1') }

  if (-not $SkipE2E) {
    $e2eReport = Join-Path $root ("docs\qa\api-e2e-{0:yyyyMMdd-HHmm}.md" -f (Get-Date))
    Gate 'api-e2e.ps1: API end-to-end suite' { & $ps -NoProfile -ExecutionPolicy Bypass -File (Join-Path $root 'scripts\api-e2e.ps1') -ReportPath $e2eReport }
  }

  Write-Host "`n##### npm audit (runtime dependencies, informational) #####" -ForegroundColor Cyan
  foreach ($d in 'backend', 'frontend') {
    Push-Location (Join-Path $root $d)
    npm audit --omit=dev --audit-level=high
    $c = $LASTEXITCODE
    Pop-Location
    $results.Add([pscustomobject]@{ Result = $(if ($c -eq 0) { 'PASS' } else { 'REVIEW' }); Gate = "npm audit ($d): high or critical findings need a human look" })
  }

  if (-not $SkipBackup) {
    Gate 'backup-db.ps1: database backup' { & $ps -NoProfile -ExecutionPolicy Bypass -File (Join-Path $root 'scripts\backup-db.ps1') }
    $dump = Get-ChildItem (Join-Path $root 'backups') -Filter *.dump -ErrorAction SilentlyContinue | Sort-Object LastWriteTime | Select-Object -Last 1
    if ($dump) {
      Gate 'restore-check.ps1: restore drill into a scratch database' { & $ps -NoProfile -ExecutionPolicy Bypass -File (Join-Path $root 'scripts\restore-check.ps1') -File $dump.FullName }
    } else {
      $results.Add([pscustomobject]@{ Result = 'FAIL'; Gate = 'restore-check.ps1: no backup file found' })
    }
  }
} finally {
  if ($passwordSetHere) { Remove-Item Env:HF_DEMO_PASSWORD -ErrorAction SilentlyContinue }
}

Write-Host "`n===== RELEASE GATE SUMMARY =====" -ForegroundColor Cyan
$results | Format-Table Result, Gate -AutoSize -Wrap
$fail = @($results | Where-Object { $_.Result -eq 'FAIL' }).Count
$review = @($results | Where-Object { $_.Result -eq 'REVIEW' }).Count
$report = Join-Path $root ("docs\qa\release-gate-{0:yyyyMMdd-HHmm}.md" -f (Get-Date))
$lines = @("# Release gate $(Get-Date -Format 'yyyy-MM-dd HH:mm')", '', '| Result | Gate |', '|---|---|')
$lines += $results | ForEach-Object { "| $($_.Result) | $($_.Gate) |" }
$lines | Set-Content -Encoding utf8 $report
Write-Host "Written: $report"
Write-Host ("{0} FAIL, {1} REVIEW, {2} PASS" -f $fail, $review, @($results | Where-Object { $_.Result -eq 'PASS' }).Count) -ForegroundColor $(if ($fail) { 'Red' } elseif ($review) { 'Yellow' } else { 'Green' })
exit $(if ($fail) { 1 } else { 0 })
