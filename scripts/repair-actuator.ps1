# =============================================================================
#  ANIS ACTUATOR REPAIR - downloads the verified bridge + actuator from GitHub,
#  syntax-gates them, starts bridge + app with ONE shared token, and proves
#  the actuator end-to-end. PS 5.1.
#
#  Run:
#    powershell -ExecutionPolicy Bypass -File "$HOME\repair-actuator.ps1"
# =============================================================================

$ErrorActionPreference = 'Stop'
$repo   = Join-Path $env:USERPROFILE 'ANIS-build\Anis3.OMain'
$branch = 'vibe/actuator-reconverge-f44265'
$raw    = "https://raw.githubusercontent.com/anisbharadwaj/Anis3.OMain/$branch"
$stamp  = Get-Date -Format 'yyyyMMdd-HHmmss'

[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12

function Step { param([string]$t) Write-Host "==> $t" -ForegroundColor Cyan }
function Ok   { param([string]$t) Write-Host "    OK   $t" -ForegroundColor Green }
function Bad  { param([string]$t) Write-Host "    FAIL $t" -ForegroundColor Red }
function Fail { param([string]$t) Bad $t; throw $t }

Step 'Checking repo'
if (-not (Test-Path (Join-Path $repo 'package.json'))) { Fail "No repo at $repo" }
Ok "repo $repo"

$pyCmd = Get-Command python -ErrorAction SilentlyContinue
if (-not $pyCmd) { $pyCmd = Get-Command py -ErrorAction SilentlyContinue }
if (-not $pyCmd) { Fail 'Python not found on PATH' }
$pyExe = $pyCmd.Source
Ok "python $pyExe"

# ---------------------------------------------------------- 0. current state
Step 'Current state of your server.py (before any fix)'
$curPy = Join-Path $repo 'local-bridge\server.py'
if (Test-Path $curPy) {
    $curLines = (Get-Content $curPy).Count
    $curMain  = Select-String -Path $curPy -Pattern 'def main' -Quiet
    $curGuard = Select-String -Path $curPy -Pattern '__main__' -Quiet
    Write-Host ("     installed file: $curLines lines, def main: $curMain, __main__: $curGuard") -ForegroundColor Yellow
} else {
    Write-Host '     local-bridge\server.py does not exist' -ForegroundColor Yellow
}

# ---------------------------------------------------------- 1. download
Step 'Downloading verified bridge + actuator from GitHub (exact bytes, no pasting)'
$serverPy = Join-Path $repo 'local-bridge\server.py'
$actTs    = Join-Path $repo 'src\lib\anis\act.ts'

Copy-Item $serverPy "$serverPy.bak-$stamp" -Force -ErrorAction SilentlyContinue
Copy-Item $actTs    "$actTs.bak-$stamp"    -Force -ErrorAction SilentlyContinue

Invoke-WebRequest "$raw/local-bridge/server.py" -OutFile "$serverPy.down" -UseBasicParsing
Invoke-WebRequest "$raw/src/lib/anis/act.ts"    -OutFile "$actTs.down"    -UseBasicParsing

# ---------------------------------------------------------- 2. gates
$pyText = [System.IO.File]::ReadAllText("$serverPy.down")
if (($pyText -split "`n").Count -lt 400) { Fail "downloaded server.py is too small ($((($pyText -split "`n").Count)) lines) - download failed" }
if (-not $pyText.Contains('def main'))    { Fail 'downloaded server.py has no def main' }
if (-not $pyText.Contains('__main__'))    { Fail 'downloaded server.py has no __main__ guard' }

$actText = [System.IO.File]::ReadAllText("$actTs.down")
if (-not $actText.Contains('tryAction')) { Fail 'downloaded act.ts has no tryAction' }

& $pyExe -c "import ast,sys; ast.parse(open(sys.argv[1],encoding='utf-8').read())" "$serverPy.down" 2>$null | Out-Null
if ($LASTEXITCODE -ne 0) { Fail 'downloaded server.py failed the Python syntax gate' }

Move-Item "$serverPy.down" $serverPy -Force
Move-Item "$actTs.down"    $actTs    -Force
$lineCount = (Get-Content $serverPy).Count
Ok "bridge file installed and syntax-verified ($lineCount lines)"
Ok 'actuator act.ts installed'

# ---------------------------------------------------------- 3. clean slate
Step 'Stopping stale ANIS processes'
Get-CimInstance Win32_Process -Filter "Name='python.exe'" |
    Where-Object { $_.CommandLine -like '*server.py*' } |
    ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
Get-CimInstance Win32_Process -Filter "Name='node.exe'" |
    Where-Object { $_.CommandLine -like '*vite*' } |
    ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
Start-Sleep 2
foreach ($i in 1..6) {
    if (-not (Get-NetTCPConnection -LocalPort 8770 -State Listen -ErrorAction SilentlyContinue)) { break }
    Start-Sleep -Milliseconds 500
}
Ok 'port 8770 free'

# ---------------------------------------------------------- 4. one shared token
$pairing = $null
foreach ($l in (Get-Content (Join-Path $repo '.env'))) {
    if ("$l" -match '^\s*ANIS_BRIDGE_PAIRING_TOKEN\s*=\s*(.*)$') { $pairing = $Matches[1].Trim() }
}
if (-not $pairing) { Fail '.env has no ANIS_BRIDGE_PAIRING_TOKEN' }
$env:ANIS_BRIDGE_PAIRING_TOKEN = $pairing
$env:ANIS_BRIDGE_FILE_ROOT = $env:USERPROFILE
$env:ANIS_ACTUATOR_FULL = '1'
Ok 'env set from .env (token hidden) - bridge and app will inherit the SAME token'

# ---------------------------------------------------------- 5. start + pair test
Step 'Starting bridge (output captured to local-bridge\bridge.out)'
$outLog = Join-Path $repo 'local-bridge\bridge.out'
Remove-Item $outLog -Force -ErrorAction SilentlyContinue
Start-Process powershell -ArgumentList '-NoExit', '-Command', "& '$pyExe' 'local-bridge\server.py' *>&1 | Tee-Object -FilePath 'local-bridge\bridge.out'" -WorkingDirectory $repo
$health = $false
foreach ($i in 1..15) {
    try {
        $r = Invoke-WebRequest 'http://127.0.0.1:8770/health' -UseBasicParsing -TimeoutSec 2 -ErrorAction Stop
        if ($r.StatusCode -eq 200) { $health = $true; break }
    } catch { Start-Sleep -Milliseconds 800 }
}
if ($health) {
    Ok 'bridge UP'
} else {
    Bad 'bridge did not come up - diagnosing automatically'
    Step 'What the bridge window printed (from bridge.out)'
    $captured = Get-Content $outLog -ErrorAction SilentlyContinue
    if ($captured) { $captured | Select-Object -First 40 | ForEach-Object { Write-Host "     | $_" -ForegroundColor Yellow } }
    else { Write-Host '     (bridge.out is empty or missing)' -ForegroundColor Yellow }
    Step 'Running the bridge in THIS window for 8 seconds to catch the real error'
    $job = Start-Job -ScriptBlock { Set-Location $using:repo; & $using:pyExe 'local-bridge\server.py' *>&1 | Out-String }
    if (Wait-Job $job -Timeout 8) { }
    else { Stop-Job $job }
    $fgOut = (Receive-Job $job) -join "`n"
    Remove-Job $job -Force -ErrorAction SilentlyContinue
    if ($fgOut.Trim()) {
        Write-Host '     bridge printed this before stopping:' -ForegroundColor Yellow
        $fgOut -split "`n" | Select-Object -First 40 | ForEach-Object { Write-Host "     | $_" -ForegroundColor Yellow }
    } else {
        Write-Host '     bridge ran silently for 8s with no output (killed by the timeout)' -ForegroundColor Yellow
    }
    Fail 'bridge did not come up - paste the ENTIRE output above to me'
}

Step 'Direct /pair test with the .env token'
$pairOk = $false
try {
    $resp = Invoke-RestMethod -Uri 'http://127.0.0.1:8770/pair' -Method Post `
        -Body (@{ pairing_token = $pairing } | ConvertTo-Json) `
        -ContentType 'application/json' -TimeoutSec 10 -ErrorAction Stop
    if ($resp.session_token) { $pairOk = $true }
} catch { }
if ($pairOk) { Ok 'PAIR ACCEPTED' } else { Fail 'pair REJECTED even though bridge is up - paste this output to me' }

# ---------------------------------------------------------- 6. app + proof
Step 'Starting app'
Start-Process powershell -ArgumentList '-NoExit', '-Command', 'npm run dev -- --port 8080 --strictPort' -WorkingDirectory $repo
$appUp = $false
foreach ($i in 1..60) {
    try {
        $r = Invoke-WebRequest 'http://localhost:8080/' -UseBasicParsing -TimeoutSec 3 -ErrorAction Stop
        if ($r.StatusCode -ge 200 -and $r.StatusCode -lt 500) { $appUp = $true; break }
    } catch { Start-Sleep -Milliseconds 1000 }
}
if (-not $appUp) { Fail 'dev server did not answer within 60s - check the npm window' }
Ok 'app UP on http://localhost:8080'

Step 'End-to-end proof: ANIS opens youtube (Edge WILL open)'
[System.Net.WebRequest]::DefaultWebProxy = $null
$b = @{ mode = 'assistant'; provider = 'auto'; messages = @(@{ role = 'user'; content = 'open youtube' }) } | ConvertTo-Json -Depth 5
$receipt = ''
try {
    $r = Invoke-WebRequest 'http://127.0.0.1:8080/api/chat' -Method POST -Body $b -ContentType 'application/json' -UseBasicParsing -TimeoutSec 120 -Proxy $null
    $receipt = $r.Content -replace "`r?`n", ' '
} catch {
    Bad "chat probe failed - $($_.Exception.Message)"
}
if ($receipt.Contains('[OK] Opening youtube in Edge')) {
    Ok 'EVERYTHING WORKS: [OK] Opening youtube in Edge'
} else {
    Bad 'receipt was:'
    Write-Host ("         " + $receipt.Substring(0, [Math]::Min(300, $receipt.Length))) -ForegroundColor DarkGray
}

Write-Host ''
Write-Host "Rollback: Copy-Item '$serverPy.bak-$stamp' '$serverPy' -Force" -ForegroundColor Cyan
Write-Host 'Daily start from now on: double-click "ANIS 3.0" on your Desktop.' -ForegroundColor Cyan
