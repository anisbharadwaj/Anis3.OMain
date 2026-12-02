# ANIS 3.0 launcher - PowerShell 5.1 compatible.
# Starts the dev server if it is not already running, waits for it to answer,
# then opens ANIS in a dedicated Edge app window (no browser bars) so it feels
# like a desktop app. Never elevates, never changes Windows settings.

$ErrorActionPreference = "SilentlyContinue"

$repoRoot = Split-Path -Parent $PSScriptRoot
Set-Location $repoRoot

$port = 8080
$url = "http://localhost:$port"

function Test-PortUp([int]$p) {
    $c = Test-NetConnection -ComputerName 127.0.0.1 -Port $p -InformationLevel Quiet -WarningAction SilentlyContinue
    return $c
}

# Give the server-side chat route the gemini-brain endpoint and anon key from
# .env so the verified owner key actually powers chat (not just the badge).
$envFile = Join-Path $repoRoot ".env"
if (Test-Path $envFile) {
    Get-Content $envFile | ForEach-Object {
        if ($_ -match '^\s*VITE_SUPABASE_URL\s*=\s*(.+?)\s*$') {
            $env:ANIS_GEMINI_BRAIN_URL = "$($Matches[1].Trim())/functions/v1/gemini-brain"
        }
        if ($_ -match '^\s*VITE_SUPABASE_ANON_KEY\s*=\s*(.+?)\s*$') {
            $env:ANIS_SUPABASE_ANON_KEY = $Matches[1].Trim()
        }
    }
    if ($env:ANIS_GEMINI_BRAIN_URL) {
        Write-Host "==> gemini-brain endpoint: $env:ANIS_GEMINI_BRAIN_URL" -ForegroundColor DarkGray
    } else {
        Write-Host "    NOTE: .env has no VITE_SUPABASE_URL - Gemini chat will be unavailable." -ForegroundColor Yellow
    }
}

$serverStartedByUs = $false
if (-not (Test-PortUp $port)) {
    Write-Host "==> Starting the ANIS server on port $port..." -ForegroundColor Cyan
    $npm = (Get-Command npm.cmd -ErrorAction SilentlyContinue)
    if (-not $npm) { $npm = (Get-Command npm -ErrorAction SilentlyContinue) }
    if (-not $npm) {
        Write-Host "    npm was not found. Install Node.js LTS from https://nodejs.org first." -ForegroundColor Red
        exit 1
    }
    Start-Process -FilePath $npm.Source -ArgumentList "run dev -- --host --port $port --strictPort" -WorkingDirectory $repoRoot -WindowStyle Minimized
    $serverStartedByUs = $true
    for ($i = 0; $i -lt 60; $i++) {
        Start-Sleep -Seconds 1
        if (Test-PortUp $port) { break }
    }
}

if (-not (Test-PortUp $port)) {
    Write-Host "    The ANIS server did not come up on port $port within 60s." -ForegroundColor Red
    Write-Host "    Check that no firewall rule is blocking localhost, then retry." -ForegroundColor Red
    exit 1
}
Write-Host "    OK: ANIS is answering at $url" -ForegroundColor Green

$edge = "C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"
if (-not (Test-Path $edge)) { $edge = "C:\Program Files\Microsoft\Edge\Application\msedge.exe" }
if (Test-Path $edge) {
    Start-Process -FilePath $edge -ArgumentList "--app=$url"
    Write-Host "==> ANIS opened in an Edge app window." -ForegroundColor Green
} else {
    Start-Process $url
    Write-Host "==> Edge not found; opened the default browser instead." -ForegroundColor Yellow
}

if (-not $serverStartedByUs) {
    Write-Host "    (Server was already running - reused it.)" -ForegroundColor DarkGray
}
