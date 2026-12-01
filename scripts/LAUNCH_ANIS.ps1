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
