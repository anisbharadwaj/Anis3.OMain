# ANIS 3.0 - Ollama connection test. PowerShell 5.1 compatible.
# Read-only by default. A short test generation runs ONLY with -TestModel <name>.

param(
    [string]$TestModel = "",
    [string]$BaseUrl = "http://127.0.0.1:11434"
)

$ErrorActionPreference = "Continue"

function Write-Step([string]$msg) { Write-Host "==> $msg" -ForegroundColor Cyan }
function Write-Ok([string]$msg)   { Write-Host "    OK: $msg" -ForegroundColor Green }
function Write-Warn2([string]$msg){ Write-Host "    WARN: $msg" -ForegroundColor Yellow }
function Write-Fail([string]$msg) { Write-Host "    FAIL: $msg" -ForegroundColor Red }

Write-Step "Ollama CLI check"
$cliFound = $false
try {
    $v = & ollama --version 2>&1 | Out-String
    if ($LASTEXITCODE -eq 0) {
        $cliFound = $true
        Write-Ok $v.Trim()
    }
} catch { }
if (-not $cliFound) {
    Write-Warn2 "ollama CLI not on PATH (this alone does not mean the server is down)."
}

Write-Step "Server API check at $BaseUrl/api/tags"
$tags = $null
try {
    $tags = Invoke-RestMethod -Uri "$BaseUrl/api/tags" -Method Get -TimeoutSec 5
    Write-Ok "Server is responding"
} catch {
    Write-Fail "Server did not respond at $BaseUrl"
    Write-Host "    Fix: open the Ollama Windows app, or run 'ollama serve' in a separate window." -ForegroundColor Yellow
    Write-Host "    If you get a bind error, Ollama is already running - just re-test." -ForegroundColor Yellow
    exit 2
}

Write-Step "Installed models"
$models = @()
if ($tags -and $tags.models) {
    foreach ($m in $tags.models) {
        $sizeGb = [math]::Round($m.size / 1GB, 2)
        $models += $m.name
        Write-Ok ("{0}  ({1} GB)" -f $m.name, $sizeGb)
    }
} else {
    Write-Warn2 "No models found via /api/tags. Pull one with: ollama pull qwen3:4b"
}

$expected = @("qwen3:4b", "llama3.2:3b", "qwen2.5:7b")
$missing = @($expected | Where-Object { $models -notcontains $_ })
if ($missing.Count -gt 0) {
    Write-Warn2 ("Missing expected models (ANIS will not download them without your approval): " + ($missing -join ", "))
}

if ($TestModel -ne "") {
    Write-Step "Short test generation with $TestModel (may take a while on first load)"
    $body = @{ model = $TestModel; messages = @(@{ role = "user"; content = "Reply with exactly: ANIS OK" }); stream = $false } | ConvertTo-Json -Depth 5
    try {
        $resp = Invoke-RestMethod -Uri "$BaseUrl/api/chat" -Method Post -Body $body -ContentType "application/json" -TimeoutSec 120
        $text = ""
        if ($resp.message -and $resp.message.content) { $text = $resp.message.content }
        Write-Ok ("Response: " + $text.Trim())
        Write-Ok ("Tokens evaluated: " + $resp.eval_count + ", duration ms: " + [math]::Round($resp.total_duration / 1000000))
    } catch {
        Write-Fail "Test generation failed: $($_.Exception.Message)"
    }
} else {
    Write-Host ""
    Write-Host "No generation test ran (read-only check). To test a model:" -ForegroundColor Cyan
    Write-Host "    powershell -File scripts\TEST_ANIS_OLLAMA.ps1 -TestModel qwen3:4b"
    Write-Host "    (This consumes local compute only - no quota, no cloud calls.)"
}
