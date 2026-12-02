# ANIS 3.0 - stop the local bridge. PowerShell 5.1 compatible.
# Only stops python processes that are running local-bridge\server.py.

$ErrorActionPreference = "Continue"

$stopped = 0
Get-CimInstance Win32_Process -Filter "Name like 'python%' or Name like 'py%'" | ForEach-Object {
    $cmdline = $_.CommandLine
    if ($cmdline -and $cmdline -like "*local-bridge*server.py*") {
        Write-Host ("Stopping bridge process PID " + $_.ProcessId) -ForegroundColor Cyan
        $null = Invoke-CimMethod -InputObject $_ -MethodName Terminate
        $stopped++
    }
}

if ($stopped -eq 0) {
    Write-Host "No ANIS local bridge process found. Nothing to stop." -ForegroundColor Yellow
} else {
    Write-Host ("Stopped " + $stopped + " bridge process(es).") -ForegroundColor Green
}

try {
    $null = Invoke-RestMethod -Uri "http://127.0.0.1:8770/health" -Method Get -TimeoutSec 2
    Write-Host "WARNING: something still answers on port 8770. Inspect it manually:" -ForegroundColor Red
    Write-Host "  netstat -ano | findstr :8770"
} catch {
    Write-Host "Port 8770 is clear." -ForegroundColor Green
}
