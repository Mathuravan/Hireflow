<#
 Read-only live check of security response headers on the running API and web app (success AND error responses).
 Run:  powershell -ExecutionPolicy Bypass -File scripts\check-headers.ps1      Options: -Api http://localhost:4000 -Web http://localhost:3000
 It sends plain GET requests and prints header names/values only. Exit code 1 if anything fails.
 Strict-Transport-Security is reported for information; it is expected to be absent over plain HTTP.
#>
param([string]$Api = 'http://localhost:4000', [string]$Web = 'http://localhost:3000')

$expected = [ordered]@{
  'x-content-type-options' = 'nosniff'
  'x-frame-options'        = 'DENY'
  'referrer-policy'        = 'strict-origin-when-cross-origin'
  'permissions-policy'     = 'camera=(), microphone=(), geolocation=()'
}

function Get-HeaderMap([string]$url) {
  $map = @{}
  foreach ($line in (& curl.exe -s -D - -o NUL $url)) {
    if ($line -match '^([^:\s]+):\s*(.*?)\s*$') { $map[$Matches[1].ToLower()] = $Matches[2] }
  }
  return $map
}

$targets = @(
  @{ Name = 'API /health 200';  Url = "$Api/health" },
  @{ Name = 'API /auth/me 401'; Url = "$Api/auth/me" },
  @{ Name = 'API 404';          Url = "$Api/no-such-route" },
  @{ Name = 'Web / 200';        Url = "$Web/" },
  @{ Name = 'Web /login 200';   Url = "$Web/login" }
)

$rows = New-Object System.Collections.Generic.List[object]
foreach ($t in $targets) {
  $h = Get-HeaderMap $t.Url
  if ($h.Count -eq 0) { $rows.Add([pscustomobject]@{ Result = 'FAIL'; Target = $t.Name; Header = '(no response)'; Observed = 'service not reachable' }); continue }
  foreach ($k in $expected.Keys) {
    $rows.Add([pscustomobject]@{ Result = $(if ($h[$k] -eq $expected[$k]) { 'PASS' } else { 'FAIL' }); Target = $t.Name; Header = $k; Observed = $h[$k] })
  }
  $rows.Add([pscustomobject]@{ Result = $(if ($h.ContainsKey('x-powered-by')) { 'FAIL' } else { 'PASS' }); Target = $t.Name; Header = 'x-powered-by absent'; Observed = $h['x-powered-by'] })
  $hsts = if ($h.ContainsKey('strict-transport-security')) { $h['strict-transport-security'] } else { '(absent; expected over plain HTTP)' }
  $rows.Add([pscustomobject]@{ Result = 'INFO'; Target = $t.Name; Header = 'strict-transport-security'; Observed = $hsts })
}

# Result first, so the important column is never dropped on a narrow console.
$rows | Format-Table Result, Target, Header, Observed -AutoSize -Wrap
$fail = @($rows | Where-Object { $_.Result -eq 'FAIL' }).Count
Write-Host ("{0} header checks failed" -f $fail) -ForegroundColor $(if ($fail) { 'Red' } else { 'Green' })
exit $(if ($fail) { 1 } else { 0 })
