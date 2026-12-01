# ANIS 3.0 - full read-only diagnostics. PowerShell 5.1 compatible.
# This script changes nothing on the PC. It only reads and reports.

$ErrorActionPreference = "Continue"

function Write-Section([string]$msg) {
    Write-Host ""
    Write-Host ("== " + $msg + " ==") -ForegroundColor Cyan
}

Write-Section "System"
$cs = Get-CimInstance Win32_ComputerSystem
$os = Get-CimInstance Win32_OperatingSystem
Write-Host ("  Machine: {0}" -f $cs.Manufacturer + " " + $cs.Model)
Write-Host ("  OS: {0}" -f $os.Caption)
Write-Host ("  RAM total: {0:N1} GB, free: {1:N1} GB" -f ($cs.TotalPhysicalMemory/1GB), ($os.FreePhysicalMemory*1KB/1GB))
$upspan = (Get-Date) - $os.LastBootUpTime
Write-Host ("  Uptime: {0}d {1}h {2}m" -f $upspan.Days, $upspan.Hours, $upspan.Minutes)

Write-Section "Disk"
Get-CimInstance Win32_LogicalDisk -Filter "DriveType=3" | ForEach-Object {
    Write-Host ("  {0} free {1:N1} GB of {2:N1} GB" -f $_.DeviceID, ($_.FreeSpace/1GB), ($_.Size/1GB))
}

Write-Section "Network (read-only)"
$adapters = Get-NetAdapter -ErrorAction SilentlyContinue | Where-Object { $_.Status -eq "Up" }
if ($adapters) {
    foreach ($a in $adapters) { Write-Host ("  UP: {0} ({1})" -f $a.Name, $a.InterfaceDescription) }
} else {
    Write-Host "  No connected adapters found."
}
$dns = try { (Resolve-DnsName -Name "ollama.com" -Type A -ErrorAction Stop | Select-Object -First 1).IPAddress } catch { $null }
if ($dns) { Write-Host ("  DNS resolution OK: " + $dns) } else { Write-Host "  DNS resolution failed." }

Write-Section "Ollama"
$ollamaResponding = $false
try {
    $tags = Invoke-RestMethod -Uri "http://127.0.0.1:11434/api/tags" -Method Get -TimeoutSec 5
    $ollamaResponding = $true
    Write-Host "  Server: RESPONDING at http://127.0.0.1:11434"
    foreach ($m in $tags.models) {
        Write-Host ("    {0}  ({1:N2} GB)" -f $m.name, ($m.size/1GB))
    }
} catch {
    Write-Host "  Server: NOT RESPONDING. Open the Ollama Windows app or run 'ollama serve'."
}
$proc = Get-Process -Name "ollama*" -ErrorAction SilentlyContinue
if ($proc) { foreach ($p in $proc) { Write-Host ("  Process: {0} (PID {1})" -f $p.ProcessName, $p.Id) } }

Write-Section "ANIS bridge (optional local sidecar)"
try {
    $bridge = Invoke-RestMethod -Uri "http://127.0.0.1:8770/health" -Method Get -TimeoutSec 3
    Write-Host ("  Bridge: RESPONDING - " + $bridge.bridge)
} catch {
    Write-Host "  Bridge: not running (that is fine unless you need desktop actions)."
    Write-Host "  Start with: powershell -File scripts\START_ANIS_LOCAL_BRIDGE.ps1"
}

Write-Section "Camera / microphone devices (enumeration only, no capture)"
$cams = Get-CimInstance Win32_PnPEntity -ErrorAction SilentlyContinue | Where-Object { $_.PNPClass -eq "Camera" }
if ($cams) { foreach ($c in $cams) { Write-Host ("  Camera: " + $c.Name) } } else { Write-Host "  No camera devices detected." }
$audio = Get-CimInstance Win32_SoundDevice -ErrorAction SilentlyContinue
if ($audio) { foreach ($a in $audio) { Write-Host ("  Audio: " + $a.Name) } }

Write-Host ""
Write-Host "Diagnostics complete. Nothing was changed on this PC." -ForegroundColor Green
