# ANIS 3.0 - manual update check + safe upgrade helper. PowerShell 5.1 compatible.
# Never deletes user data. Preserves memory, settings and credentials.

param(
    [string]$RepoUrl = "https://github.com/anisbharadwaj/Anis3.OMain"
)

$ErrorActionPreference = "Stop"

function Write-Step([string]$m) { Write-Host "==> $m" -ForegroundColor Cyan }

Write-Step "Current ANIS version"
$pkgPath = Join-Path (Split-Path -Parent $PSScriptRoot) "package.json"
if (Test-Path $pkgPath) {
    $pkg = Get-Content $pkgPath -Raw | ConvertFrom-Json
    Write-Host ("  Installed version: " + $pkg.version)
} else {
    Write-Host "  package.json not found - run from the repository." -ForegroundColor Yellow
}

Write-Step "Checking latest release on GitHub"
try {
    $release = Invoke-RestMethod -Uri "$RepoUrl/releases/latest" -TimeoutSec 15
    Write-Host ("  Latest release: " + $release.tag_name + " (" + $release.published_at + ")")
    Write-Host ("  Notes: " + $release.html_url)
    if ($pkg -and $release.tag_name -and ($release.tag_name.TrimStart("v") -ne [string]$pkg.version)) {
        Write-Host ""
        Write-Host "An update appears to be available." -ForegroundColor Green
        Write-Host "To upgrade: download the release installer, verify its SHA-256 checksum," -ForegroundColor Green
        Write-Host "then run it. Windows UAC/SmartScreen will ask you to confirm - that is correct." -ForegroundColor Green
        Write-Host "Your task memory, settings and API credentials are preserved by the installer." -ForegroundColor Green
        Write-Host "Rollback: reinstall the previous release from the releases page." -ForegroundColor Green
    } else {
        Write-Host "  ANIS appears up to date."
    }
} catch {
    Write-Host "  Could not reach GitHub releases ($($_.Exception.Message))." -ForegroundColor Yellow
    Write-Host "  ANIS will not guess whether an update exists." -ForegroundColor Yellow
}

Write-Step "Backup location for user data"
Write-Host "  Task memory and settings live in browser localStorage plus the Supabase"
Write-Host "  tables; the local bridge keeps checkpoints in local-bridge\anis_bridge.sqlite3."
Write-Host "  Back up that SQLite file before any update if you use desktop checkpoints."
