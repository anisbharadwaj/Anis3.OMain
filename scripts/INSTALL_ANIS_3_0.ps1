# ANIS 3.0 installer for Windows 10/11 - PowerShell 5.1 compatible.
# Installs/updates the ANIS web app dependencies and verifies the local runtime.
# It never downloads a model, never changes Windows settings, never elevates.

param(
    [switch]$SkipTests
)

$ErrorActionPreference = "Stop"

function Write-Step([string]$msg) { Write-Host "==> $msg" -ForegroundColor Cyan }
function Write-Ok([string]$msg)   { Write-Host "    OK: $msg" -ForegroundColor Green }
function Write-Warn2([string]$msg){ Write-Host "    WARN: $msg" -ForegroundColor Yellow }

$repoRoot = Split-Path -Parent $PSScriptRoot
Set-Location $repoRoot

Write-Step "Checking prerequisites"
try { $nodeVersion = (& node --version) 2>$null } catch { $nodeVersion = $null }
if (-not $nodeVersion) {
    Write-Warn2 "Node.js was not found. Install Node.js LTS from https://nodejs.org and re-run this script."
    exit 1
} else {
    Write-Ok "Node.js $nodeVersion"
}

try { $npmVersion = (& npm --version) 2>$null } catch { $npmVersion = $null }
if (-not $npmVersion) {
    Write-Warn2 "npm was not found alongside Node.js."
    exit 1
} else {
    Write-Ok "npm $npmVersion"
}

$ollamaOk = $false
try {
    $null = & ollama --version 2>$null
    if ($LASTEXITCODE -eq 0) { $ollamaOk = $true; Write-Ok "Ollama CLI detected" }
} catch { }
if (-not $ollamaOk) {
    Write-Warn2 "Ollama CLI not found. Install from https://ollama.com/download if you want local models."
}

Write-Step "Installing npm dependencies (npm install)"
& npm install
if ($LASTEXITCODE -ne 0) { Write-Warn2 "npm install failed. Check the output above."; exit 1 }
Write-Ok "Dependencies installed"

if (-not $SkipTests) {
    Write-Step "Running the test suite"
    & npm test
    if ($LASTEXITCODE -ne 0) { Write-Warn2 "Tests failed. ANIS will still install, but review failures before use."; } else { Write-Ok "All tests passed" }
}

Write-Step "Verifying production build"
& npm run build
if ($LASTEXITCODE -ne 0) { Write-Warn2 "Build failed. Review the errors above."; exit 1 }
Write-Ok "Build succeeded"

Write-Step "Creating Start Menu + Desktop shortcuts (one-click launch)"
$launchScript = Join-Path $PSScriptRoot "LAUNCH_ANIS.ps1"
$wsh = New-Object -ComObject WScript.Shell

$startMenuDir = Join-Path $env:APPDATA "Microsoft\Windows\Start Menu\Programs"
if (-not (Test-Path $startMenuDir)) { $startMenuDir = $null }
$desktopDir = [Environment]::GetFolderPath("Desktop")

$shortcutTargets = @()
if ($startMenuDir) { $shortcutTargets += (Join-Path $startMenuDir "ANIS 3.0.lnk") }
if ($desktopDir) { $shortcutTargets += (Join-Path $desktopDir "ANIS 3.0.lnk") }

foreach ($lnkPath in $shortcutTargets) {
    try {
        $lnk = $wsh.CreateShortcut($lnkPath)
        $lnk.TargetPath = "powershell.exe"
        $lnk.Arguments = "-NoProfile -ExecutionPolicy Bypass -File `"$launchScript`""
        $lnk.WorkingDirectory = $repoRoot
        $lnk.Description = "Launch ANIS 3.0 in an Edge app window"
        $iconSource = Join-Path $repoRoot "public\icon-192.png"
        if (Test-Path $iconSource) { $lnk.IconLocation = "$iconSource, 0" }
        $lnk.Save()
        Write-Ok "Shortcut: $lnkPath"
    } catch {
        Write-Warn2 "Could not create shortcut $lnkPath — $($_.Exception.Message)"
    }
}

Write-Host ""
Write-Host "ANIS 3.0 install finished." -ForegroundColor Green
Write-Host "Launch ANIS anytime with:   double-click 'ANIS 3.0' on the Desktop / Start Menu"
Write-Host "Or run directly:            powershell -ExecutionPolicy Bypass -File scripts\LAUNCH_ANIS.ps1"
Write-Host "Check Ollama at any time:   powershell -File scripts\TEST_ANIS_OLLAMA.ps1"
Write-Host "Full diagnostics:           powershell -File scripts\ANIS_DIAGNOSTICS.ps1"
Write-Host ""
Write-Host "You must create your own provider API keys (ANIS never generates keys):"
Write-Host "  Gemini:      https://aistudio.google.com/api-keys"
Write-Host "  OpenRouter:  https://openrouter.ai/settings/keys"
Write-Host "  Groq:        https://console.groq.com/keys"
Write-Host "  Cohere:      https://dashboard.cohere.com/api-keys"
Write-Host "  Cloudflare:  https://dash.cloudflare.com/"
Write-Host "  Ollama:      no API key needed - local models only"
