@echo off
setlocal

REM Relaunch this script hidden, then exit this visible window
if "%~1" NEQ "-hidden" (
    powershell -NoProfile -ExecutionPolicy Bypass -Command "Start-Process -WindowStyle Hidden cmd.exe -ArgumentList '/c','\"\"%~f0\" -hidden\"'"
    exit /b
)

REM Ensure we are in the script directory
cd /d "%~dp0"

REM Use PowerShell to handle the rest: check Node, install deps, start server hidden, open browser
powershell -NoProfile -ExecutionPolicy Bypass -Command ^
  "$here = Split-Path -Parent '%~f0'; Set-Location $here;" ^
  "if (-not (Get-Command node -ErrorAction SilentlyContinue)) { [Console]::Error.WriteLine('ERROR: Node.js is not installed or not in PATH'); exit 1 }" ^
  "if (-not (Test-Path 'node_modules')) { Write-Host 'Installing dependencies...'; npm install | Out-Null }" ^
  "Start-Process -WindowStyle Hidden 'node' 'server.js';" ^
  "Start-Sleep -Seconds 2;" ^
  "$ip = ([System.Net.Dns]::GetHostAddresses($env:COMPUTERNAME) | Where-Object { $_.AddressFamily -eq [System.Net.Sockets.AddressFamily]::InterNetwork -and $_.ToString() -notlike '169.*' } | Select-Object -First 1).ToString();" ^
  "if ([string]::IsNullOrWhiteSpace($ip)) { $ip = 'localhost' }" ^
  "$url = ('http://{0}:3000/home.html' -f $ip); Write-Host ('Opening: {0}' -f $url);" ^
  "Start-Process $url"

endlocal
exit /b 0