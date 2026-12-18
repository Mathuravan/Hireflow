<#
 Creates a compressed PostgreSQL backup of the HireFlow database from the running Docker "db" container.
 Run from anywhere:   powershell -ExecutionPolicy Bypass -File scripts\backup-db.ps1
 Output:              backups\hireflow-YYYYMMDD-HHMMSS.dump   (custom pg_dump format, restorable with pg_restore)
 SECURITY: a backup contains personal data and password hashes. The backups\ folder is git-ignored; keep it private.
 This script only READS the database.
#>
param([string]$OutDir = '')
$root = Split-Path -Parent $PSScriptRoot
if (-not $OutDir) { $OutDir = Join-Path $root 'backups' }
New-Item -ItemType Directory -Force -Path $OutDir | Out-Null
$runId = [guid]::NewGuid().ToString('N')
$file = Join-Path $OutDir ("hireflow-{0:yyyyMMdd-HHmmss}-$runId.dump" -f (Get-Date))
$containerDump = "/tmp/hf-backup-$runId.dump"
if (Test-Path -LiteralPath $file) { throw 'The generated backup path already exists; refusing to overwrite it.' }

Push-Location $root
try {
  docker compose exec -T db sh -c 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" --no-owner -F c -f "$1"' sh $containerDump
  if ($LASTEXITCODE -ne 0) { throw 'pg_dump failed (is the db container running?)' }
  docker compose cp "db:$containerDump" $file
  if ($LASTEXITCODE -ne 0) { throw 'copying the dump out of the container failed' }
} catch {
  Write-Host "BACKUP FAILED: $_" -ForegroundColor Red
  exit 1
} finally {
  docker compose exec -T db sh -c 'rm -f "$1"' sh $containerDump | Out-Null
  Pop-Location
}
$size = (Get-Item $file).Length
if ($size -lt 1024) { Write-Host "BACKUP SUSPICIOUSLY SMALL ($size bytes): $file" -ForegroundColor Red; exit 1 }
Write-Host ("Backup written: {0} ({1:N0} KB)" -f $file, ($size / 1KB)) -ForegroundColor Green
Write-Host 'Next: prove it can be restored with scripts\restore-check.ps1 -File <that path>'
