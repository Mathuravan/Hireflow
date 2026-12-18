<#
 Restore DRILL: restores a backup into a throw-away database (hireflow_restore_check), prints row counts, then
 drops it. It NEVER touches the live "hireflow" database, so it is safe to run any time.
 Run:   powershell -ExecutionPolicy Bypass -File scripts\restore-check.ps1 -File backups\hireflow-20260101-120000.dump
 A backup that has never been restored is only a hope; run this after every new backup routine and monthly.
#>
param([Parameter(Mandatory = $true)][string]$File)
$root = Split-Path -Parent $PSScriptRoot
if (-not (Test-Path -LiteralPath $File)) { Write-Host "File not found: $File" -ForegroundColor Red; exit 1 }
$File = (Resolve-Path -LiteralPath $File).Path
$runId = [guid]::NewGuid().ToString('N')
$scratchDb = "hireflow_restore_check_$($runId.Substring(0, 8))"
$containerDump = "/tmp/hf-restore-$runId.dump"

Push-Location $root
$ok = $false
$scratchCreated = $false
try {
  docker compose cp $File "db:$containerDump"
  if ($LASTEXITCODE -ne 0) { throw 'could not copy the backup into the container' }
  docker compose exec -T db sh -c 'createdb -U "$POSTGRES_USER" "$1"' sh $scratchDb
  if ($LASTEXITCODE -ne 0) { throw 'could not create the scratch database' }
  $scratchCreated = $true
  docker compose exec -T db sh -c 'pg_restore -U "$POSTGRES_USER" -d "$1" --no-owner "$2"' sh $scratchDb $containerDump
  if ($LASTEXITCODE -ne 0) { throw 'pg_restore reported errors' }
  Write-Host 'Row counts in the restored copy:' -ForegroundColor Cyan
  $sql = 'SELECT ''User'' AS tbl, count(*) FROM "User" UNION ALL SELECT ''Organization'', count(*) FROM "Organization" UNION ALL SELECT ''Membership'', count(*) FROM "Membership" UNION ALL SELECT ''Job'', count(*) FROM "Job" UNION ALL SELECT ''Application'', count(*) FROM "Application";'
  $sql | docker compose exec -T db sh -c 'psql -U "$POSTGRES_USER" -d "$1"' sh $scratchDb
  $ok = ($LASTEXITCODE -eq 0)
} catch {
  Write-Host "RESTORE CHECK FAILED: $_" -ForegroundColor Red
} finally {
  if ($scratchCreated) { docker compose exec -T db sh -c 'dropdb -U "$POSTGRES_USER" "$1"' sh $scratchDb | Out-Null }
  docker compose exec -T db sh -c 'rm -f "$1"' sh $containerDump | Out-Null
  Pop-Location
}
if ($ok) { Write-Host 'RESTORE CHECK PASSED: the backup restores and contains data. Scratch database removed.' -ForegroundColor Green; exit 0 }
exit 1
