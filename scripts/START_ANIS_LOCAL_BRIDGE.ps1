# ANIS 3.0 - start the local bridge. PowerShell 5.1 compatible.
# The bridge binds to 127.0.0.1 only. A pairing token is generated and shown;
# the ANIS web app must present it once to obtain a session token.

param(
    [int]$Port = 8770,
    [string]$RepoRoot = (Split-Path -Parent $PSScriptRoot)
)

$ErrorActionPreference = "Stop"

# Reuse an existing bridge if one is already listening - never start a duplicate.
try {
    $existing = Invoke-RestMethod -Uri "http://127.0.0.1:$Port/health" -Method Get -TimeoutSec 2
    if ($existing.status -eq "ok") {
        Write-Host "ANIS local bridge is already running on port $Port. Not starting a second one." -ForegroundColor Yellow
        exit 0
    }
} catch { }

$py = Get-Command python -ErrorAction SilentlyContinue
if (-not $py) { $py = Get-Command py -ErrorAction SilentlyContinue }
if (-not $py) {
    Write-Host "Python 3.11+ was not found. Install it from https://www.python.org/downloads/ (check 'Add to PATH')." -ForegroundColor Red
    exit 1
}

$bytes = New-Object byte[] 32
[System.Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes)
$pairingToken = [Convert]::ToBase64String($bytes).Replace("+", "-").Replace("/", "_").TrimEnd("=")

$env:ANIS_BRIDGE_PORT = "$Port"
$env:ANIS_BRIDGE_PAIRING_TOKEN = $pairingToken
$env:ANIS_OLLAMA_URL = "http://127.0.0.1:11434"

$script = Join-Path $RepoRoot "local-bridge\server.py"
if (-not (Test-Path $script)) {
    Write-Host "local-bridge\server.py not found at $script" -ForegroundColor Red
    exit 1
}

Write-Host "Starting ANIS 3.0 local bridge on http://127.0.0.1:$Port ..." -ForegroundColor Cyan
Write-Host ""
Write-Host "PAIRING TOKEN (shown once - paste it into ANIS Settings > Local Bridge):" -ForegroundColor Yellow
Write-Host $pairingToken -ForegroundColor Yellow
Write-Host ""
Write-Host "Stop later with: powershell -File scripts\STOP_ANIS_LOCAL_BRIDGE.ps1"

$runner = $py.Source
& $runner $script
