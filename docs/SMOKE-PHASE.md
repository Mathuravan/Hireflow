# Smoke test for the new routes (PowerShell; untested script, so a FAIL may be a script mistake)
Uses demo accounts only. Variable names avoid PowerShell's case-insensitive clashes. Wait a minute between runs (login rate limit: 10/min).

```powershell
$D = Join-Path $env:TEMP "hf-phase"; New-Item -ItemType Directory -Force $D | Out-Null
$B = "localhost:4000"
function Call($method, $path, $jar, $obj) {
  $a = @("-s","-X",$method,"-w","`n%{http_code}")
  if ($jar) { $a += @("-b","$D\$jar.jar") }
  if ($null -ne $obj) { ($obj | ConvertTo-Json -Compress) | Set-Content -Encoding ascii "$D\body.json"; $a += @("-H","Content-Type: application/json","-d","@$D\body.json") }
  $out = @(& curl.exe @a "$B$path")
  $body = if ($out.Count -gt 1) { ($out[0..($out.Count-2)] -join "`n") } else { "" }
  [pscustomobject]@{ Code = [int]$out[-1]; Body = $body }
}
function Login($email, $jar) {
  (@{email=$email; password="DemoPassw0rd!"} | ConvertTo-Json -Compress) | Set-Content -Encoding ascii "$D\login.json"
  [int](& curl.exe -s -o NUL -w "%{http_code}" -c "$D\$jar.jar" -H "Content-Type: application/json" -d "@$D\login.json" "$B/auth/login")
}
function Check($name, $expect, $got) { $r = if ("$got" -eq "$expect") {"PASS"} else {"FAIL"}; "{0,-60} expected {1}  got {2}  {3}" -f $name, $expect, $got, $r }

Check "login candidate" 200 (Login "candidate@demo.test" "cand")
Check "login acme recruiter" 200 (Login "recruiter@acme.test" "rec")
Check "login platform admin (admin@acme.test)" 200 (Login "admin@acme.test" "adm")
Check "login globex recruiter" 200 (Login "recruiter@globex.test" "glx")

Check "anonymous GET /admin/overview" 401 (Call GET "/admin/overview" $null $null).Code
Check "candidate GET /admin/overview" 403 (Call GET "/admin/overview" "cand" $null).Code
Check "recruiter GET /admin/overview" 403 (Call GET "/admin/overview" "rec" $null).Code
$ov = Call GET "/admin/overview" "adm" $null
Check "platform admin GET /admin/overview" 200 $ov.Code
"overview: " + $ov.Body
Check "recruiter POST /orgs (org creation restricted)" 403 (Call POST "/orgs" "rec" @{name="Nope Corp"; slug="nope-corp"}).Code
Check "platform admin POST /admin/orgs, unknown admin email" 404 (Call POST "/admin/orgs" "adm" @{name="Ghost Corp"; slug="ghost-corp"; adminEmail="nobody@nowhere.test"}).Code
$me = Call GET "/auth/me" "adm" $null
Check "/auth/me reports isPlatformAdmin" "True" (($me.Body | ConvertFrom-Json).isPlatformAdmin)

$found = (Call GET "/admin/users?q=candidate@demo" "adm" $null).Body | ConvertFrom-Json
Check "admin user search finds the candidate" 1 @($found.items).Count
$candId = $found.items[0].id

Check "candidate PUT /me/profile" 200 (Call PUT "/me/profile" "cand" @{headline="QA headline"; skills=@("ts","sql")}).Code
$prof = (Call GET "/me/profile" "cand" $null).Body | ConvertFrom-Json
Check "candidate GET /me/profile returns the headline" "QA headline" $prof.headline
Check "profile with unknown field rejected" 400 (Call PUT "/me/profile" "cand" @{headline="x"; userId="abc"}).Code

$acmeOrg = (Call GET "/auth/me" "rec" $null).Body | ConvertFrom-Json
$acme = $acmeOrg.memberships[0].organizationId
$glxOrg = (Call GET "/auth/me" "glx" $null).Body | ConvertFrom-Json
$glxId = $glxOrg.memberships[0].organizationId
Check "acme recruiter views candidate who applied to Acme" 200 (Call GET "/orgs/$acme/candidates/$candId" "rec" $null).Code
Check "globex recruiter uses Acme org id" 403 (Call GET "/orgs/$acme/candidates/$candId" "glx" $null).Code
"Globex recruiter, own org, same candidate (expect 404 if the candidate never applied to Globex): " + (Call GET "/orgs/$glxId/candidates/$candId" "glx" $null).Code
Check "candidate cannot view candidate pages" 403 (Call GET "/orgs/$acme/candidates/$candId" "cand" $null).Code

Remove-Item "$D\*.jar","$D\*.json"
```
