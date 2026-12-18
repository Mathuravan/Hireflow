<#
 HireFlow one-command verification (Windows PowerShell).
 Run from anywhere:   powershell -ExecutionPolicy Bypass -File scripts\verify.ps1
 Options:             -SkipBuild  (skip the two production builds)   -SkipLive  (skip Docker/HTTP/login checks)
 It changes no application data. It runs typechecks, tests, builds and health checks. Demo login checks require
 HF_DEMO_EMAILS and HF_DEMO_PASSWORD; they are skipped when either is not set. Login credentials and cookies are never printed.
#>
param([switch]$SkipBuild, [switch]$SkipLive)

$root = Split-Path -Parent $PSScriptRoot
$results = New-Object System.Collections.Generic.List[object]
function Add-Result($name, $ok, $detail = '') {
  $results.Add([pscustomobject]@{ Check = $name; Result = $(if ($ok) { 'PASS' } else { 'FAIL' }); Detail = $detail })
}

function Run-Step($name, $dir, $command) {
  Write-Host "`n=== $name ===" -ForegroundColor Cyan
  Push-Location (Join-Path $root $dir)
  $code = 1
  try { Invoke-Expression $command; $code = $LASTEXITCODE } catch { Write-Host $_ -ForegroundColor Red } finally { Pop-Location }
  Add-Result $name ($code -eq 0)
}

function Http-Check($name, $url, $expect) {
  $got = (& curl.exe -s -o NUL -w "%{http_code}" $url)
  Add-Result $name ("$got" -eq "$expect") "expected $expect, got $got"
}

Run-Step 'Backend typecheck'   'backend'  'npm run typecheck'
Run-Step 'Backend tests'       'backend'  'npm test'
Run-Step 'Prisma schema valid' 'backend'  'npx prisma validate'
Run-Step 'Frontend typecheck'  'frontend' 'npm run typecheck'
if (-not $SkipBuild) {
  Run-Step 'Backend build'       'backend'  'npm run build'
  Run-Step 'Frontend build'      'frontend' 'npm run build'
}

if (-not $SkipLive) {
  Write-Host "`n=== Live checks (Docker must be running) ===" -ForegroundColor Cyan
  docker compose -f (Join-Path $root 'docker-compose.yml') ps
  Http-Check 'API /health'            'http://localhost:4000/health' 200
  Http-Check 'API /health/ready'      'http://localhost:4000/health/ready' 200
  Http-Check 'Web /'                  'http://localhost:3000/' 200
  Http-Check 'Web /recruiter/vacancies' 'http://localhost:3000/recruiter/vacancies' 200
  Http-Check 'API protected route without login' 'http://localhost:4000/auth/me' 401

  if ($env:HF_DEMO_PASSWORD -and $env:HF_DEMO_EMAILS) {
    $tmp = Join-Path $env:TEMP ("hf-verify-login-$([guid]::NewGuid().ToString('N')).json")
    $i = 0
    $demoEmails = @($env:HF_DEMO_EMAILS -split ',' | ForEach-Object { $_.Trim() } | Where-Object { $_ })
    try {
      foreach ($email in $demoEmails) {
        $i++
        (@{ email = $email; password = $env:HF_DEMO_PASSWORD } | ConvertTo-Json -Compress) | Set-Content -Encoding ascii $tmp
        $got = (& curl.exe -s -o NUL -w "%{http_code}" -H "Content-Type: application/json" -d "@$tmp" http://localhost:4000/auth/login)
        $hint = switch ("$got") { '401' { 'configured credential rejected' } '429' { 'rate limited (10 logins/min): wait a minute' } '000' { 'API not reachable' } default { '' } }
        Add-Result "Demo login $i" ("$got" -eq '200') "got $got $hint"
      }
    } finally {
      Remove-Item -LiteralPath $tmp -ErrorAction SilentlyContinue
    }
  } else {
    Write-Host 'Demo login checks NOT RUN: set HF_DEMO_EMAILS and HF_DEMO_PASSWORD to existing demo credentials.' -ForegroundColor Yellow
  }
}

Write-Host "`n=== GIT (information only) ===" -ForegroundColor Cyan
Push-Location $root
git --no-pager status --short
git --no-pager log -3 --oneline
git --no-pager rev-list --left-right --count origin/main...HEAD 2>$null | ForEach-Object { Write-Host "behind/ahead of origin/main: $_" }
Pop-Location

Write-Host "`n=== SUMMARY ===" -ForegroundColor Cyan
$results | Format-Table -AutoSize
$failed = @($results | Where-Object { $_.Result -eq 'FAIL' }).Count
Write-Host ("{0} passed, {1} failed" -f ($results.Count - $failed), $failed) -ForegroundColor $(if ($failed) { 'Red' } else { 'Green' })
exit $(if ($failed) { 1 } else { 0 })
