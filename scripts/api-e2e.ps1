<#
 HireFlow API end-to-end suite (Windows PowerShell 7).  Needs the API running (docker compose up).
 Run:      powershell -ExecutionPolicy Bypass -File scripts\api-e2e.ps1
 Options:  -Api http://localhost:4000   -Web http://localhost:3000   -ReportPath docs\qa\api-e2e-report.md

 What it does: registers 4 throw-away users, has the demo platform admin create 2 throw-away organizations,
 then checks about 220 behaviors over real HTTP: public board filters and paging, candidate flows, recruiter vacancy
 lifecycle and pipeline, organization admin, platform admin, authorization, cross-organization isolation, sessions, CORS.
 It never edits or deletes your existing demo data. It does leave its own QA users/organizations behind (the API has no
 delete for them); their names contain the run number. Cookie files live in a temp folder that is deleted at the end;
 nothing secret is printed. Set HF_DEMO_PASSWORD to the existing demo password before running; it is never guessed.
 This covers the API side of QA groups 1 to 7. The browser side (what the screens look like) still needs the checklist.
#>
param(
  [string]$Api = 'http://localhost:4000',
  [string]$Web = 'http://localhost:3000',
  [string]$ReportPath = ''
)

if (-not $env:HF_DEMO_PASSWORD) {
  Write-Host 'BLOCKED: set HF_DEMO_PASSWORD before running; no QA data was created.' -ForegroundColor Yellow
  exit 2
}
if ($ReportPath -and (Test-Path -LiteralPath $ReportPath)) {
  Write-Host 'BLOCKED: the report path already exists; choose a new path to avoid overwriting it.' -ForegroundColor Yellow
  exit 2
}
$DemoPassword = $env:HF_DEMO_PASSWORD
$work = Join-Path $env:TEMP ('hf-e2e-' + [guid]::NewGuid().ToString('N').Substring(0, 8))
New-Item -ItemType Directory -Path $work | Out-Null
$results = New-Object System.Collections.Generic.List[object]
$script:reqTimes = @(); $script:loginTimes = @(); $script:regTimes = @()

# ---------------- helpers ----------------
function Pace([string]$name, [int]$limit) {
  # Stay safely under the API rate limits (global 120/min, login 10/min, register 5/min).
  $recent = @((Get-Variable -Scope Script -Name $name -ValueOnly) | Where-Object { ((Get-Date) - $_).TotalSeconds -lt 60 })
  if ($recent.Count -ge $limit) {
    $wait = [math]::Ceiling(61 - ((Get-Date) - $recent[0]).TotalSeconds)
    if ($wait -gt 0) { Write-Host "  (pausing $wait s to stay under the API rate limit)" -ForegroundColor DarkGray; Start-Sleep -Seconds $wait }
    $recent = @($recent | Where-Object { ((Get-Date) - $_).TotalSeconds -lt 60 })
  }
  Set-Variable -Scope Script -Name $name -Value @($recent + (Get-Date))
}

function Call([string]$Method, [string]$Path, [string]$Jar = '', $Body = $null, [string]$Cookie = '') {
  Pace 'reqTimes' 100
  $a = @('-s', '-X', $Method, '-w', "`n%{http_code}")
  if ($Jar) { $a += @('-b', (Join-Path $work "$Jar.jar")) }
  if ($Cookie) { $a += @('-H', "Cookie: $Cookie") }
  if ($null -ne $Body) {
    $f = Join-Path $work 'body.json'
    ($Body | ConvertTo-Json -Compress -Depth 6) | Set-Content -Encoding ascii -Path $f
    $a += @('-H', 'Content-Type: application/json', '-d', "@$f")
  }
  $out = @(& curl.exe @a "$Api$Path")
  $code = 0
  [void][int]::TryParse(("$($out[-1])").Trim(), [ref]$code)
  $text = if ($out.Count -gt 1) { ($out[0..($out.Count - 2)] -join "`n") } else { '' }
  $json = $null
  if ($text) { try { $json = $text | ConvertFrom-Json } catch { } }
  [pscustomobject]@{ Code = $code; Text = $text; Json = $json }
}

function Register([string]$Email, [string]$Name, [string]$Jar) {
  Pace 'regTimes' 4
  $f = Join-Path $work 'reg.json'
  (@{ email = $Email; name = $Name; password = $pw } | ConvertTo-Json -Compress) | Set-Content -Encoding ascii $f
  [int](& curl.exe -s -o NUL -w '%{http_code}' -c (Join-Path $work "$Jar.jar") -H 'Content-Type: application/json' -d "@$f" "$Api/auth/register")
}

function Login([string]$Email, [string]$Password, [string]$Jar) {
  Pace 'loginTimes' 9
  $f = Join-Path $work 'login.json'
  (@{ email = $Email; password = $Password } | ConvertTo-Json -Compress) | Set-Content -Encoding ascii $f
  [int](& curl.exe -s -o NUL -w '%{http_code}' -c (Join-Path $work "$Jar.jar") -H 'Content-Type: application/json' -d "@$f" "$Api/auth/login")
}

function Q([string]$text) { [uri]::EscapeDataString($text) }
function N($x) { if ($null -eq $x) { 0 } else { @($x).Count } }

function Section([string]$title) { Write-Host "`n=== $title ===" -ForegroundColor Cyan }

function Check([string]$Group, [string]$Name, $Expect, $Got) {
  $ok = ("$Got" -eq "$Expect")
  $label = if ($ok) { 'PASS' } else { 'FAIL' }
  $results.Add([pscustomobject]@{ Group = $Group; Check = $Name; Expected = "$Expect"; Got = "$Got"; Result = $label })
  Write-Host ("  [{0}] {1}  (expected {2}, got {3})" -f $label, $Name, $Expect, $Got) -ForegroundColor $(if ($ok) { 'Green' } else { 'Red' })
}

function Blocked([string]$Group, [string]$Name, [string]$Why) {
  $results.Add([pscustomobject]@{ Group = $Group; Check = $Name; Expected = ''; Got = $Why; Result = 'BLOCKED' })
  Write-Host "  [BLOCKED] $Name ($Why)" -ForegroundColor Yellow
}

function Finish([int]$exitCode) {
  Write-Host "`n=== SUMMARY BY GROUP ===" -ForegroundColor Cyan
  $results | Group-Object Group | ForEach-Object {
    [pscustomobject]@{
      Group   = $_.Name
      Pass    = @($_.Group | Where-Object { $_.Result -eq 'PASS' }).Count
      Fail    = @($_.Group | Where-Object { $_.Result -eq 'FAIL' }).Count
      Blocked = @($_.Group | Where-Object { $_.Result -eq 'BLOCKED' }).Count
    }
  } | Format-Table -AutoSize
  $bad = @($results | Where-Object { $_.Result -ne 'PASS' })
  if ($bad.Count -gt 0) {
    Write-Host 'Not passing:' -ForegroundColor Red
    $bad | Format-Table Group, Check, Expected, Got, Result -AutoSize -Wrap
  }
  $pass = @($results | Where-Object { $_.Result -eq 'PASS' }).Count
  Write-Host ("TOTAL: {0} checks, {1} PASS, {2} not passing" -f $results.Count, $pass, $bad.Count) -ForegroundColor $(if ($bad.Count) { 'Red' } else { 'Green' })
  if ($ReportPath) {
    $dir = Split-Path -Parent $ReportPath
    if ($dir) { New-Item -ItemType Directory -Force -Path $dir | Out-Null }
    $lines = @("# API end-to-end run $(Get-Date -Format 'yyyy-MM-dd HH:mm')", '', "API: $Api", '', '| Group | Check | Expected | Got | Result |', '|---|---|---|---|---|')
    $lines += $results | ForEach-Object { "| $($_.Group) | $($_.Check) | $($_.Expected) | $($_.Got) | $($_.Result) |" }
    New-Item -ItemType File -Path $ReportPath -ErrorAction Stop | Out-Null
    $lines | Set-Content -Encoding utf8 $ReportPath
    Write-Host "Report written to $ReportPath"
  }
  Remove-Item -Recurse -Force $work -ErrorAction SilentlyContinue
  exit $exitCode
}

# ---------------- setup ----------------
$health = Call GET '/health'
if ($health.Code -ne 200) { Write-Host "API not reachable at $Api (HTTP $($health.Code)). Start it first: docker compose up -d" -ForegroundColor Red; Remove-Item -Recurse -Force $work; exit 2 }

$s = Get-Random -Minimum 10000 -Maximum 99999
$pw = "E2e-Throwaway-$s!"
$em = @{ founder = "e2e-founder-$s@qa.test"; recruiter = "e2e-recruiter-$s@qa.test"; canda = "e2e-cand-a-$s@qa.test"; candb = "e2e-cand-b-$s@qa.test" }
Write-Host "Run number $s"

Section 'SETUP'
Check 'Setup' 'register founder' 201 (Register $em.founder 'E2E Founder' 'founder')
Check 'Setup' 'register recruiter' 201 (Register $em.recruiter 'E2E Recruiter' 'recruiter')
Check 'Setup' 'register candidate A' 201 (Register $em.canda 'E2E Candidate A' 'canda')
Check 'Setup' 'register candidate B' 201 (Register $em.candb 'E2E Candidate B' 'candb')

$c = Login 'admin@acme.test' $DemoPassword 'adm'
Check 'Setup' 'demo platform admin login' 200 $c
if ($c -ne 200) {
  Blocked 'Setup' 'everything that needs the platform admin' "login returned $c (401 = different password; set `$env:HF_DEMO_PASSWORD, do not guess)"
  Finish 2
}
$haveAcme = ((Login 'recruiter@acme.test' $DemoPassword 'acmerec') -eq 200)
$haveGlx = ((Login 'recruiter@globex.test' $DemoPassword 'glx') -eq 200)
Check 'Setup' 'demo Acme recruiter login' 200 $(if ($haveAcme) { 200 } else { 'failed' })
Check 'Setup' 'demo Globex recruiter login' 200 $(if ($haveGlx) { 200 } else { 'failed' })

$r = Call POST '/admin/orgs' 'adm' @{ name = "E2E Org $s"; slug = "e2e-org-$s"; adminEmail = $em.founder }
Check 'Setup' 'platform admin creates QA organization' 201 $r.Code
$org = $r.Json.id
$r = Call POST '/admin/orgs' 'adm' @{ name = "E2E Other $s"; slug = "e2e-other-$s"; adminEmail = $em.founder }
Check 'Setup' 'platform admin creates second QA organization' 201 $r.Code
if (-not $org) { Blocked 'Setup' 'rest of the suite' 'QA organization was not created'; Finish 2 }
Check 'Setup' 'platform admin assigns the recruiter' 201 (Call POST "/admin/orgs/$org/members" 'adm' @{ email = $em.recruiter; role = 'RECRUITER' }).Code

$founderId = (Call GET '/auth/me' 'founder').Json.id
$candAId = (Call GET '/auth/me' 'canda').Json.id
$candBId = (Call GET '/auth/me' 'candb').Json.id

$acmeOrg = $null; $acmeBefore = $null
if ($haveAcme) {
  $acmeOrg = (Call GET '/auth/me' 'acmerec').Json.memberships[0].organizationId
  $acmeBefore = (Call GET "/orgs/$acmeOrg/metrics" 'acmerec').Json.totalApplications
}
$glxOrg = $null
if ($haveGlx) { $glxOrg = (Call GET '/auth/me' 'glx').Json.memberships[0].organizationId }

function NewJob([string]$Title, [string]$Location, [string]$Type) {
  Call POST "/orgs/$org/jobs" 'founder' @{ title = $Title; description = 'End-to-end test vacancy used by the automated QA run.'; location = $Location; employmentType = $Type }
}
$tBackend = "E2E Backend Developer $s"; $tDesign = "E2E Designer $s"; $tDraft = "E2E Draft Role $s"; $tClosed = "E2E Closed Role $s"
$j1 = (NewJob $tBackend 'Colombo' 'FULL_TIME'); Check 'Setup' 'create vacancy 1' 201 $j1.Code
$j2 = (NewJob $tDesign 'Remote' 'CONTRACT'); Check 'Setup' 'create vacancy 2' 201 $j2.Code
$j3 = (NewJob $tDraft 'Kandy' 'PART_TIME'); Check 'Setup' 'create vacancy 3 (stays draft)' 201 $j3.Code
$j4 = (NewJob $tClosed 'Galle' 'INTERNSHIP'); Check 'Setup' 'create vacancy 4 (will be closed)' 201 $j4.Code
$job1 = $j1.Json.id; $job2 = $j2.Json.id; $job3 = $j3.Json.id; $job4 = $j4.Json.id
Check 'Setup' 'publish vacancy 1' 200 (Call PATCH "/orgs/$org/jobs/$job1" 'founder' @{ status = 'PUBLISHED' }).Code
Check 'Setup' 'publish vacancy 2' 200 (Call PATCH "/orgs/$org/jobs/$job2" 'founder' @{ status = 'PUBLISHED' }).Code
Check 'Setup' 'publish vacancy 4' 200 (Call PATCH "/orgs/$org/jobs/$job4" 'founder' @{ status = 'PUBLISHED' }).Code
Check 'Setup' 'close vacancy 4' 200 (Call DELETE "/orgs/$org/jobs/$job4" 'founder').Code

# ---------------- G1 public board ----------------
Section 'G1 PUBLIC JOB BOARD AND SEARCH'
function Pub([string]$qs) { Call GET "/jobs?$qs" }
$qs = Q "$s"
Check 'G1' 'anonymous can read the board' 200 (Pub 'pageSize=2').Code
Check 'G1' 'keyword finds exactly the 2 published QA jobs (draft and closed excluded)' 2 (Pub "q=$qs").Json.total
Check 'G1' 'keyword is case-insensitive' 1 (Pub "q=$(Q "e2e backend developer $s")").Json.total
Check 'G1' 'draft job is not listed' 0 (Pub "q=$(Q $tDraft)").Json.total
Check 'G1' 'closed job is not listed' 0 (Pub "q=$(Q $tClosed)").Json.total
Check 'G1' 'location filter Colombo' 1 (Pub "q=$qs&location=Colombo").Json.total
Check 'G1' 'location filter Remote' 1 (Pub "q=$qs&location=Remote").Json.total
Check 'G1' 'location with no match' 0 (Pub "q=$qs&location=Nowhereville").Json.total
Check 'G1' 'type filter CONTRACT' 1 (Pub "q=$qs&type=CONTRACT").Json.total
Check 'G1' 'type filter FULL_TIME' 1 (Pub "q=$qs&type=FULL_TIME").Json.total
Check 'G1' 'type filter PART_TIME (draft only) finds none' 0 (Pub "q=$qs&type=PART_TIME").Json.total
Check 'G1' 'combined keyword + location + type matches' 1 (Pub "q=$(Q "Designer $s")&location=Remote&type=CONTRACT").Json.total
Check 'G1' 'combined filters with a wrong type match nothing' 0 (Pub "q=$(Q "Designer $s")&location=Remote&type=FULL_TIME").Json.total
Check 'G1' 'clearing the filters returns the full list' $true ((Pub 'pageSize=50').Json.total -ge 2)
$p1 = Pub "q=$qs&pageSize=1&page=1"; $p2 = Pub "q=$qs&pageSize=1&page=2"; $p3 = Pub "q=$qs&pageSize=1&page=3"
Check 'G1' 'paging: page 1 has 1 item' 1 (N $p1.Json.items)
Check 'G1' 'paging: page 2 has 1 item' 1 (N $p2.Json.items)
Check 'G1' 'paging: page 1 and 2 differ' $true ($p1.Json.items[0].id -ne $p2.Json.items[0].id)
Check 'G1' 'paging: page 3 is empty' 0 (N $p3.Json.items)
Check 'G1' 'paging: total stays 2' 2 $p3.Json.total
Check 'G1' 'page size over the limit is rejected' 400 (Pub 'pageSize=999').Code
Check 'G1' 'page 0 is rejected' 400 (Pub 'page=0').Code
Check 'G1' 'unknown type value is rejected' 400 (Pub 'type=HACKER').Code
Check 'G1' 'detail of a published job' 200 (Call GET "/jobs/$job1").Code
Check 'G1' 'detail of a draft job is hidden' 404 (Call GET "/jobs/$job3").Code
Check 'G1' 'detail of a closed job is hidden' 404 (Call GET "/jobs/$job4").Code
Check 'G1' 'detail with a malformed id' 400 (Call GET '/jobs/not-a-uuid').Code
$board = Pub 'pageSize=50'
Check 'G1' 'board entries expose no internal fields' $true (-not ($board.Text -match 'organizationId|passwordHash'))

# ---------------- G2 candidate ----------------
Section 'G2 CANDIDATE'
$me = Call GET '/auth/me' 'canda'
Check 'G2' 'candidate session works' 200 $me.Code
Check 'G2' 'candidate has no organization memberships' 0 (N $me.Json.memberships)
Check 'G2' '/auth/me never returns a password hash' $true (-not ($me.Text -match 'passwordHash'))
Check 'G2' 'anonymous apply is refused' 401 (Call POST "/jobs/$job1/applications").Code
$a = Call POST "/jobs/$job1/applications" 'canda'; Check 'G2' 'candidate A applies to vacancy 1' 201 $a.Code
$appA = $a.Json.id
Check 'G2' 'duplicate application is refused' 409 (Call POST "/jobs/$job1/applications" 'canda').Code
Check 'G2' 'applying to a draft job is refused' 404 (Call POST "/jobs/$job3/applications" 'canda').Code
Check 'G2' 'applying to a closed job is refused' 404 (Call POST "/jobs/$job4/applications" 'canda').Code
Check 'G2' 'applying to an unknown job' 404 (Call POST '/jobs/00000000-0000-4000-8000-000000000000/applications' 'canda').Code
Check 'G2' 'applying with a malformed id' 400 (Call POST '/jobs/abc/applications' 'canda').Code
$b = Call POST "/jobs/$job2/applications" 'candb'; Check 'G2' 'candidate B applies to vacancy 2' 201 $b.Code
$appB = $b.Json.id
$mineA = Call GET '/me/applications' 'canda'
Check 'G2' 'candidate A sees exactly 1 application' 1 $mineA.Json.total
Check 'G2' 'it starts as SUBMITTED' 'SUBMITTED' $mineA.Json.items[0].stage
Check 'G2' 'candidate B sees only their own' 1 (Call GET '/me/applications' 'candb').Json.total
Check 'G2' "candidate A's list never contains B's job" $true (-not ($mineA.Text -match $job2))
Check 'G2' 'profile can be read (empty default is fine)' 200 (Call GET '/me/profile' 'canda').Code
Check 'G2' 'profile saves' 200 (Call PUT '/me/profile' 'canda' @{ headline = 'Backend Developer'; location = 'Colombo'; summary = 'QA run profile'; skills = @('TypeScript', 'SQL') }).Code
$prof = (Call GET '/me/profile' 'canda').Json
Check 'G2' 'profile persists: headline' 'Backend Developer' $prof.headline
Check 'G2' 'profile persists: two skills' 2 (N $prof.skills)
Check 'G2' 'profile with an unknown field is refused' 400 (Call PUT '/me/profile' 'canda' @{ headline = 'x'; userId = 'abc' }).Code
Check 'G2' 'headline over 120 characters is refused' 400 (Call PUT '/me/profile' 'canda' @{ headline = ('a' * 121) }).Code
Check 'G2' '31 skills are refused' 400 (Call PUT '/me/profile' 'canda' @{ skills = @(1..31 | ForEach-Object { "s$_" }) }).Code
Check 'G2' 'anonymous profile read is refused' 401 (Call GET '/me/profile').Code
Check 'G2' 'candidate cannot list organization vacancies' 403 (Call GET "/orgs/$org/jobs" 'canda').Code
Check 'G2' 'candidate cannot list organization applications' 403 (Call GET "/orgs/$org/applications" 'canda').Code
Check 'G2' 'candidate cannot create a vacancy' 403 (Call POST "/orgs/$org/jobs" 'canda' @{ title = 'Nope role'; description = 'should never be stored ok'; location = 'Colombo' }).Code
Check 'G2' 'candidate cannot read organization metrics' 403 (Call GET "/orgs/$org/metrics" 'canda').Code
Check 'G2' "candidate cannot read another candidate's detail page" 403 (Call GET "/orgs/$org/candidates/$candBId" 'canda').Code
Check 'G2' 'an organization admin cannot apply (candidate-only rule)' 403 (Call POST "/jobs/$job1/applications" 'founder').Code
Check 'G2' 'an organization recruiter cannot apply (candidate-only rule)' 403 (Call POST "/jobs/$job1/applications" 'recruiter').Code

# ---------------- G3 recruiter ----------------
Section 'G3 RECRUITER'
$jobs = Call GET "/orgs/$org/jobs" 'recruiter'
Check 'G3' 'recruiter lists the organization vacancies' 200 $jobs.Code
Check 'G3' 'all 4 vacancies are listed (draft and closed included)' 4 (N $jobs.Json)
$v = Call POST "/orgs/$org/jobs" 'recruiter' @{ title = "E2E Lifecycle Role $s"; description = 'Vacancy used for the lifecycle checks.'; location = 'Colombo'; employmentType = 'FULL_TIME' }
Check 'G3' 'create a vacancy (starts as a draft)' 201 $v.Code
Check 'G3' 'new vacancy status is DRAFT' 'DRAFT' $v.Json.status
$job5 = $v.Json.id
Check 'G3' 'edit title' 200 (Call PATCH "/orgs/$org/jobs/$job5" 'recruiter' @{ title = "E2E Lifecycle Role $s (edited)" }).Code
Check 'G3' 'edit persists' "E2E Lifecycle Role $s (edited)" ((Call GET "/orgs/$org/jobs" 'recruiter').Json | Where-Object { $_.id -eq $job5 }).title
Check 'G3' 'a draft is not public yet' 2 (Pub "q=$qs").Json.total
Check 'G3' 'publish' 200 (Call PATCH "/orgs/$org/jobs/$job5" 'recruiter' @{ status = 'PUBLISHED' }).Code
Check 'G3' 'published vacancy appears on the public board' 3 (Pub "q=$qs").Json.total
Check 'G3' 'unpublish' 200 (Call PATCH "/orgs/$org/jobs/$job5" 'recruiter' @{ status = 'DRAFT' }).Code
Check 'G3' 'unpublished vacancy leaves the public board' 2 (Pub "q=$qs").Json.total
Check 'G3' "unpublished vacancy's detail page is hidden" 404 (Call GET "/jobs/$job5").Code
Check 'G3' 'publish again' 200 (Call PATCH "/orgs/$org/jobs/$job5" 'recruiter' @{ status = 'PUBLISHED' }).Code
Check 'G3' 'close' 200 (Call DELETE "/orgs/$org/jobs/$job5" 'recruiter').Code
Check 'G3' 'closed vacancy leaves the public board' 2 (Pub "q=$qs").Json.total
Check 'G3' 'a closed vacancy cannot be edited' 400 (Call PATCH "/orgs/$org/jobs/$job5" 'recruiter' @{ title = 'Should not change' }).Code
Check 'G3' 'vacancy with an unknown field is refused' 400 (Call POST "/orgs/$org/jobs" 'recruiter' @{ title = 'Tenant hijack'; description = 'Trying to set the organization.'; location = 'Colombo'; organizationId = $glxOrg }).Code

$apps = Call GET "/orgs/$org/applications?pageSize=50" 'recruiter'
Check 'G3' 'recruiter sees both QA applications' 2 $apps.Json.total
$rowA = $apps.Json.items | Where-Object { $_.id -eq $appA }
Check 'G3' 'row shows the right candidate' $em.canda $rowA.candidate.email
Check 'G3' 'row shows the right vacancy' $tBackend $rowA.job.title
Check 'G3' 'stage filter works' 1 (Call GET "/orgs/$org/applications?stage=SUBMITTED&jobId=$job1" 'recruiter').Json.total
$stage = "/orgs/$org/applications/$appA/stage"
Check 'G3' 'skipping a stage (SUBMITTED to OFFER) is refused' 422 (Call PATCH $stage 'recruiter' @{ toStage = 'OFFER'; expectedVersion = 0 }).Code
Check 'G3' 'a stale version is refused' 409 (Call PATCH $stage 'recruiter' @{ toStage = 'SCREENING'; expectedVersion = 5 }).Code
$m1 = Call PATCH $stage 'recruiter' @{ toStage = 'SCREENING'; expectedVersion = 0 }
Check 'G3' 'valid move to SCREENING' 200 $m1.Code
Check 'G3' 'version increases by one' 1 $m1.Json.version
Check 'G3' 'replaying the old version is refused' 409 (Call PATCH $stage 'recruiter' @{ toStage = 'SCREENING'; expectedVersion = 0 }).Code
Check 'G3' 'valid move to INTERVIEW' 200 (Call PATCH $stage 'recruiter' @{ toStage = 'INTERVIEW'; expectedVersion = 1 }).Code
Check 'G3' 'going backwards is refused' 422 (Call PATCH $stage 'recruiter' @{ toStage = 'SCREENING'; expectedVersion = 2 }).Code
Check 'G3' 'unknown stage value is refused' 400 (Call PATCH $stage 'recruiter' @{ toStage = 'HIRED'; expectedVersion = 2 }).Code
$stageB = "/orgs/$org/applications/$appB/stage"
Check 'G3' 'reject candidate B' 200 (Call PATCH $stageB 'recruiter' @{ toStage = 'REJECTED'; expectedVersion = 0 }).Code
Check 'G3' 'REJECTED is final' 422 (Call PATCH $stageB 'recruiter' @{ toStage = 'SCREENING'; expectedVersion = 1 }).Code
$hist = ((Call GET '/me/applications' 'canda').Json.items[0]).history
Check 'G3' 'candidate A sees 3 history entries' 3 (N $hist)
Check 'G3' 'history ends at INTERVIEW' 'INTERVIEW' $hist[-1].toStage
Check 'G3' "candidate B's application is REJECTED" 'REJECTED' ((Call GET '/me/applications' 'candb').Json.items[0]).stage
$cd = Call GET "/orgs/$org/candidates/$candAId" 'recruiter'
Check 'G3' 'recruiter opens candidate A detail' 200 $cd.Code
Check 'G3' 'detail shows the profile skills' 2 (N $cd.Json.user.profile.skills)
Check 'G3' 'detail shows only this organization applications' 1 (N $cd.Json.applications)
Check 'G3' 'a user who never applied here is not found' 404 (Call GET "/orgs/$org/candidates/$founderId" 'recruiter').Code
$met = Call GET "/orgs/$org/metrics" 'recruiter'
Check 'G3' 'metrics: 2 applicants' 2 $met.Json.totalApplications
Check 'G3' 'metrics: 1 in INTERVIEW' 1 $met.Json.applicationsByStage.INTERVIEW
Check 'G3' 'metrics: 1 REJECTED' 1 $met.Json.applicationsByStage.REJECTED
Check 'G3' 'metrics: active vacancies = published ones (vacancies 1 and 2)' 2 $met.Json.activeJobs

# ---------------- G4 organization admin ----------------
Section 'G4 ORGANIZATION ADMIN'
$mem = Call GET "/orgs/$org/members" 'founder'
Check 'G4' 'admin lists members' 2 (N $mem.Json)
$recMid = ($mem.Json | Where-Object { $_.user.email -eq $em.recruiter }).id
$fndMid = ($mem.Json | Where-Object { $_.user.email -eq $em.founder }).id
Check 'G4' 'recruiter cannot list members' 403 (Call GET "/orgs/$org/members" 'recruiter').Code
Check 'G4' 'recruiter cannot add members' 403 (Call POST "/orgs/$org/members" 'recruiter' @{ email = $em.candb; role = 'RECRUITER' }).Code
Check 'G4' 'recruiter cannot edit the organization' 403 (Call PATCH "/orgs/$org" 'recruiter' @{ name = 'Hijacked' }).Code
Check 'G4' 'recruiter cannot read the audit log' 403 (Call GET "/orgs/$org/audit" 'recruiter').Code
Check 'G4' 'admin adds an existing user' 201 (Call POST "/orgs/$org/members" 'founder' @{ email = $em.candb; role = 'RECRUITER' }).Code
Check 'G4' 'adding the same user again is refused' 409 (Call POST "/orgs/$org/members" 'founder' @{ email = $em.candb; role = 'RECRUITER' }).Code
Check 'G4' 'adding an unknown email is refused' 404 (Call POST "/orgs/$org/members" 'founder' @{ email = "nobody-$s@qa.test"; role = 'RECRUITER' }).Code
Check 'G4' 'invalid role is refused' 400 (Call POST "/orgs/$org/members" 'founder' @{ email = $em.candb; role = 'SUPERUSER' }).Code
$candBMid = ((Call GET "/orgs/$org/members" 'founder').Json | Where-Object { $_.user.email -eq $em.candb }).id
Check 'G4' 'promote to ADMIN' 200 (Call PATCH "/orgs/$org/members/$candBMid" 'founder' @{ role = 'ADMIN' }).Code
Check 'G4' 'demote back to RECRUITER' 200 (Call PATCH "/orgs/$org/members/$candBMid" 'founder' @{ role = 'RECRUITER' }).Code
Check 'G4' 'the only admin cannot be demoted' 409 (Call PATCH "/orgs/$org/members/$fndMid" 'founder' @{ role = 'RECRUITER' }).Code
Check 'G4' 'the only admin cannot be removed' 409 (Call DELETE "/orgs/$org/members/$fndMid" 'founder').Code
$otherOrg = (Call GET '/auth/me' 'founder').Json.memberships | Where-Object { $_.organizationId -ne $org } | Select-Object -First 1 -ExpandProperty organizationId
Check 'G4' 'a membership id from another organization is not found (IDOR)' 404 (Call DELETE "/orgs/$otherOrg/members/$candBMid" 'founder').Code
Check 'G4' 'remove a member' 204 (Call DELETE "/orgs/$org/members/$candBMid" 'founder').Code
$after = Call GET '/auth/me' 'candb'
Check 'G4' 'removed user still has an account' 200 $after.Code
Check 'G4' 'removed user has no memberships left' 0 (N $after.Json.memberships)
Check 'G4' "removed user's application is untouched" 1 (Call GET '/me/applications' 'candb').Json.total
Check 'G4' 'rename the organization' 200 (Call PATCH "/orgs/$org" 'founder' @{ name = "E2E Org $s Renamed" }).Code
Check 'G4' 'empty settings update is refused' 400 (Call PATCH "/orgs/$org" 'founder' @{}).Code
Check 'G4' 'unknown settings field is refused' 400 (Call PATCH "/orgs/$org" 'founder' @{ name = 'Valid Name'; id = 'abc' }).Code
Check 'G4' 'a slug already used elsewhere is refused' 409 (Call PATCH "/orgs/$org" 'founder' @{ slug = "e2e-other-$s" }).Code
$aud = Call GET "/orgs/$org/audit" 'founder'
Check 'G4' 'admin reads the audit log' 200 $aud.Code
$acts = @($aud.Json | ForEach-Object { $_.action })
foreach ($want in 'org.created', 'job.created', 'member.added', 'member.role_changed', 'member.removed', 'org.updated', 'application.submitted', 'application.stage_changed') {
  Check 'G4' "audit log contains $want" $true ($acts -contains $want)
}

# ---------------- G5 platform admin ----------------
Section 'G5 PLATFORM ADMIN'
$ov = Call GET '/admin/overview' 'adm'
Check 'G5' 'overview loads' 200 $ov.Code
Check 'G5' 'overview has numeric totals' $true (($ov.Json.organizations -ge 2) -and ($ov.Json.users -ge 4))
Check 'G5' 'overview has recent activity' $true ((N $ov.Json.recentActivity) -ge 1)
Check 'G5' 'organization list includes the QA organization' $true ((Call GET '/admin/orgs?pageSize=50' 'adm').Text -match "e2e-org-$s")
Check 'G5' 'duplicate organization slug is refused' 409 (Call POST '/admin/orgs' 'adm' @{ name = 'Dup'; slug = "e2e-org-$s"; adminEmail = $em.founder }).Code
Check 'G5' 'unknown first admin is refused' 404 (Call POST '/admin/orgs' 'adm' @{ name = 'Ghost'; slug = "ghost-$s"; adminEmail = "nobody-$s@qa.test" }).Code
Check 'G5' 'uppercase slug is refused' 400 (Call POST '/admin/orgs' 'adm' @{ name = 'Bad Slug'; slug = 'Bad_Slug'; adminEmail = $em.founder }).Code
Check 'G5' 'assigning an existing member again is refused' 409 (Call POST "/admin/orgs/$org/members" 'adm' @{ email = $em.recruiter; role = 'RECRUITER' }).Code
Check 'G5' 'assigning to an unknown organization' 404 (Call POST '/admin/orgs/00000000-0000-4000-8000-000000000000/members' 'adm' @{ email = $em.recruiter; role = 'RECRUITER' }).Code
Check 'G5' 'assigning an unknown user' 404 (Call POST "/admin/orgs/$org/members" 'adm' @{ email = "nobody-$s@qa.test"; role = 'RECRUITER' }).Code
$us = Call GET "/admin/users?q=$qs&pageSize=15" 'adm'
Check 'G5' 'user search finds the 4 QA users' 4 $us.Json.total
Check 'G5' 'user search by exact email' 1 (Call GET "/admin/users?q=$(Q $em.canda)" 'adm').Json.total
Check 'G5' 'user list exposes no password hash' $true (-not ($us.Text -match 'passwordHash'))
$ud = Call GET "/admin/users/$candAId" 'adm'
Check 'G5' 'user detail loads' 200 $ud.Code
Check 'G5' 'candidate detail shows no memberships' 0 (N $ud.Json.memberships)
Check 'G5' 'candidate detail shows 1 application' 1 $ud.Json._count.applications
Check 'G5' 'user detail with a malformed id' 400 (Call GET '/admin/users/abc' 'adm').Code
Check 'G5' 'user detail for an unknown user' 404 (Call GET '/admin/users/00000000-0000-4000-8000-000000000000' 'adm').Code
Check 'G5' 'platform admin flag is reported by /auth/me' $true (Call GET '/auth/me' 'adm').Json.isPlatformAdmin

# ---------------- G6 authorization ----------------
Section 'G6 PROTECTED ROUTES AND AUTHORIZATION'
foreach ($p in '/auth/me', '/me/applications', '/me/profile', "/orgs/$org/jobs", "/orgs/$org/applications", "/orgs/$org/members", "/orgs/$org/audit", "/orgs/$org/metrics", '/admin/overview', '/admin/users') {
  Check 'G6' "anonymous $p" 401 (Call GET $p).Code
}
Check 'G6' 'anonymous POST /orgs' 401 (Call POST '/orgs' '' @{ name = 'Nope Corp'; slug = 'nope-corp' }).Code
Check 'G6' 'a forged session cookie is refused' 401 (Call GET '/auth/me' '' $null 'hf_token=not.a.real.token').Code
Check 'G6' 'a malformed session cookie is refused' 401 (Call GET '/auth/me' '' $null 'hf_token=garbage').Code
Check 'G6' 'public pages ignore a bad cookie' 200 (Call GET '/jobs?pageSize=1' '' $null 'hf_token=garbage').Code
foreach ($who in 'canda', 'recruiter', 'founder') {
  Check 'G6' "$who cannot read /admin/overview" 403 (Call GET '/admin/overview' $who).Code
  Check 'G6' "$who cannot read /admin/users" 403 (Call GET '/admin/users' $who).Code
}
Check 'G6' 'recruiter cannot POST /orgs' 403 (Call POST '/orgs' 'recruiter' @{ name = 'Nope Corp'; slug = 'nope-corp' }).Code
Check 'G6' 'organization admin cannot POST /orgs' 403 (Call POST '/orgs' 'founder' @{ name = 'Nope Corp'; slug = 'nope-corp' }).Code
Check 'G6' 'candidate cannot POST /admin/orgs' 403 (Call POST '/admin/orgs' 'canda' @{ name = 'Nope'; slug = 'nope-slug'; adminEmail = $em.canda }).Code
Check 'G6' 'recruiter cannot assign users platform-wide' 403 (Call POST "/admin/orgs/$org/members" 'recruiter' @{ email = $em.canda; role = 'ADMIN' }).Code
Pace 'regTimes' 4
Check 'G6' 'nobody can promote themselves via registration' 400 (Call POST '/auth/register' '' @{ email = "e2e-evil-$s@qa.test"; name = 'Evil'; password = $pw; isPlatformAdmin = $true }).Code

# ---------------- G7 cross-organization ----------------
Section 'G7 CROSS-ORGANIZATION SECURITY'
if ($haveGlx) {
  Check 'G7' 'Globex recruiter: QA vacancies' 403 (Call GET "/orgs/$org/jobs" 'glx').Code
  Check 'G7' 'Globex recruiter: QA applications' 403 (Call GET "/orgs/$org/applications" 'glx').Code
  Check 'G7' 'Globex recruiter: QA metrics' 403 (Call GET "/orgs/$org/metrics" 'glx').Code
  Check 'G7' 'Globex recruiter: QA members' 403 (Call GET "/orgs/$org/members" 'glx').Code
  Check 'G7' 'Globex recruiter: QA candidate detail' 403 (Call GET "/orgs/$org/candidates/$candAId" 'glx').Code
  Check 'G7' 'Globex recruiter: QA stage change with the QA org id' 403 (Call PATCH $stage 'glx' @{ toStage = 'OFFER'; expectedVersion = 2 }).Code
  Check 'G7' 'Globex recruiter: QA application id under their OWN org id' 404 (Call PATCH "/orgs/$glxOrg/applications/$appA/stage" 'glx' @{ toStage = 'OFFER'; expectedVersion = 2 }).Code
  Check 'G7' 'Globex recruiter: QA candidate id under their OWN org id' 404 (Call GET "/orgs/$glxOrg/candidates/$candAId" 'glx').Code
  Check 'G7' 'Globex recruiter: QA job id under their OWN org id' 404 (Call PATCH "/orgs/$glxOrg/jobs/$job1" 'glx' @{ title = 'Hijack attempt' }).Code
  $gj = Call GET "/orgs/$glxOrg/jobs" 'glx'
  Check 'G7' 'Globex vacancy list contains no QA vacancy' $true (-not ($gj.Text -match 'E2E'))
  $ga = Call GET "/orgs/$glxOrg/applications?pageSize=50" 'glx'
  Check 'G7' 'Globex applicant list contains no QA candidate' $true (-not ($ga.Text -match 'e2e-'))
} else { Blocked 'G7' 'Globex recruiter checks' 'demo Globex login failed' }
if ($haveAcme) {
  Check 'G7' 'Acme recruiter: QA vacancies' 403 (Call GET "/orgs/$org/jobs" 'acmerec').Code
  Check 'G7' 'Acme recruiter: QA candidate detail' 403 (Call GET "/orgs/$org/candidates/$candAId" 'acmerec').Code
  Check 'G7' "QA recruiter: Acme vacancies" 403 (Call GET "/orgs/$acmeOrg/jobs" 'recruiter').Code
  Check 'G7' "QA recruiter: Acme applications" 403 (Call GET "/orgs/$acmeOrg/applications" 'recruiter').Code
  Check 'G7' "QA organization admin: edit Acme" 403 (Call PATCH "/orgs/$acmeOrg" 'founder' @{ name = 'Hijacked Acme' }).Code
  Check 'G7' "QA organization admin: Acme members" 403 (Call GET "/orgs/$acmeOrg/members" 'founder').Code
  Check 'G7' "QA organization admin: Acme audit" 403 (Call GET "/orgs/$acmeOrg/audit" 'founder').Code
  Check 'G7' 'Acme metrics are unchanged by all QA activity' $acmeBefore (Call GET "/orgs/$acmeOrg/metrics" 'acmerec').Json.totalApplications
} else { Blocked 'G7' 'Acme recruiter checks' 'demo Acme login failed' }
Check 'G7' 'QA metrics count only QA applications' 2 (Call GET "/orgs/$org/metrics" 'founder').Json.totalApplications

# ---------------- G8 sessions and input ----------------
Section 'G8 SESSIONS AND INPUT'
Pace 'loginTimes' 9
Check 'G8' 'wrong password' 401 (Call POST '/auth/login' '' @{ email = $em.canda; password = 'wrong-password-1' }).Code
Pace 'loginTimes' 9
Check 'G8' 'unknown email gives the same status' 401 (Call POST '/auth/login' '' @{ email = "nobody-$s@qa.test"; password = 'wrong-password-1' }).Code
Pace 'loginTimes' 9
Check 'G8' 'malformed email' 400 (Call POST '/auth/login' '' @{ email = 'not-an-email'; password = 'x' }).Code
Pace 'regTimes' 4
Check 'G8' 'registering an existing email' 409 (Call POST '/auth/register' '' @{ email = $em.canda; name = 'Dup'; password = $pw }).Code
Pace 'regTimes' 4
Check 'G8' 'short password' 400 (Call POST '/auth/register' '' @{ email = "e2e-short-$s@qa.test"; name = 'Short'; password = 'short' }).Code
Check 'G8' 'login with the right password' 200 (Login $em.canda $pw 'canda2')
Check 'G8' 'second session works' 200 (Call GET '/auth/me' 'canda2').Code
Check 'G8' 'logout' 204 (Call POST '/auth/logout' 'canda2').Code
Check 'G8' 'the logged-out cookie is refused' 401 (Call GET '/auth/me' 'canda2').Code
Check 'G8' 'logout also revoked the other session of the same user' 401 (Call GET '/auth/me' 'canda').Code
Check 'G8' 'logging in again works' 200 (Login $em.canda $pw 'canda3')

# ---------------- G9 CORS ----------------
Section 'G9 CORS'
function Cors([string]$Origin) {
  Pace 'reqTimes' 100
  (& curl.exe -s -D - -o NUL -X OPTIONS -H "Origin: $Origin" -H 'Access-Control-Request-Method: POST' -H 'Access-Control-Request-Headers: content-type' "$Api/auth/login") -join "`n"
}
$ok = Cors $Web
Check 'G9' 'the web origin is allowed' $true ($ok -match "(?im)^access-control-allow-origin:\s*$([regex]::Escape($Web))\s*$")
Check 'G9' 'credentials are allowed for it' $true ($ok -match '(?im)^access-control-allow-credentials:\s*true')
Check 'G9' 'a foreign origin gets no allow header' $true (-not ((Cors 'https://evil.example') -match '(?im)^access-control-allow-origin:'))

Finish $(if (@($results | Where-Object { $_.Result -ne 'PASS' }).Count) { 1 } else { 0 })
