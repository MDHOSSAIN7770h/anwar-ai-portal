@echo off
title ANWAR AI PORTAL - Public Online Mobile Link (Any Network)
color 0e
cd /d "%~dp0"

echo ========================================================================
echo   ANWAR AI PORTAL - PUBLIC ONLINE LINK FOR ALL MOBILE USERS
echo   (Shares your live External Hard Disk directly to Mobile Data/Wi-Fi)
echo ========================================================================
echo.

:: Ensure local server is running first
set "APP_PORT="
for %%P in (8080 8081 8888 9090) do (
    powershell -NoProfile -ExecutionPolicy Bypass -Command "try { $r = Invoke-WebRequest -Uri 'http://127.0.0.1:%%P/server-info' -TimeoutSec 1 -UseBasicParsing; if($r.StatusCode -eq 200){ exit 0 } else { exit 1 } } catch { exit 1 }" >nul 2>nul
    if not errorlevel 1 (
        set "APP_PORT=%%P"
        goto :start_tunnel
    )
)

where python >nul 2>nul
if not errorlevel 1 (
    start "ANWAR AI PORTAL Server" /D "%~dp0" cmd /k "python server.py"
) else (
    start "ANWAR AI PORTAL Server" /D "%~dp0" powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0server.ps1"
)
timeout /t 2 >nul
set "APP_PORT=8080"
if exist "%~dp0data\active_port.txt" set /p APP_PORT=<"%~dp0data\active_port.txt"

:start_tunnel
echo Local External Disk Server is active on Port %APP_PORT%.
echo.
where cloudflared >nul 2>nul
if not errorlevel 1 (
    echo Launching Cloudflare Public HTTPS Link...
    cloudflared tunnel --url http://127.0.0.1:%APP_PORT%
    pause
    exit
)

where ssh >nul 2>nul
if not errorlevel 1 (
    echo Creating Live Public HTTPS URL via built-in OpenSSH (localhost.run)...
    echo Share the https://... URL shown below with any Mobile user anywhere!
    echo (Keep this window open; press Ctrl+C to stop sharing.)
    echo.
    ssh -o StrictHostKeyChecking=no -R 80:127.0.0.1:%APP_PORT% nokey@localhost.run
    pause
    exit
)

echo Neither cloudflared nor ssh was found on this PC.
echo Local Wi-Fi / Hotspot users can still connect via the Mobile URL shown in the Server window.
pause
