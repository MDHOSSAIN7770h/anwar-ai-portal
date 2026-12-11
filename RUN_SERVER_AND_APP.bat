@echo off
title ANWAR AI PORTAL - Any PC Launcher
color 0b
cd /d "%~dp0"

if not exist "%~dp0data" mkdir "%~dp0data"

:: Check if server is already running on port 8080..9090
for %%P in (8080 8081 8888 9090) do (
    powershell -NoProfile -ExecutionPolicy Bypass -Command "try { $r = Invoke-WebRequest -Uri 'http://127.0.0.1:%%P/server-info' -TimeoutSec 1 -UseBasicParsing; if($r.StatusCode -eq 200){ exit 0 } else { exit 1 } } catch { exit 1 }" >nul 2>nul
    if not errorlevel 1 (
        set "APP_PORT=%%P"
        goto :launch_browser
    )
)

if exist "%~dp0data\active_port.txt" del /f /q "%~dp0data\active_port.txt" >nul 2>nul

where python >nul 2>nul
if not errorlevel 1 (
    start "ANWAR AI PORTAL Server (Keep Open for Disk Save and Mobile)" /D "%~dp0" cmd /k "python server.py"
) else (
    start "ANWAR AI PORTAL Server (Keep Open for Disk Save and Mobile)" /D "%~dp0" powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0server.ps1"
)

set "APP_PORT=8080"
for /L %%i in (1,1,10) do (
    if exist "%~dp0data\active_port.txt" (
        set /p APP_PORT=<"%~dp0data\active_port.txt"
        goto :launch_browser
    )
    timeout /t 1 >nul
)

:launch_browser
set "TARGET_URL=http://localhost:%APP_PORT%/index.html"
if exist "%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe" (
    start "" "%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe" --app="%TARGET_URL%"
    exit
)
if exist "%ProgramFiles%\Microsoft\Edge\Application\msedge.exe" (
    start "" "%ProgramFiles%\Microsoft\Edge\Application\msedge.exe" --app="%TARGET_URL%"
    exit
)
if exist "%ProgramFiles%\Google\Chrome\Application\chrome.exe" (
    start "" "%ProgramFiles%\Google\Chrome\Application\chrome.exe" --app="%TARGET_URL%"
    exit
)
if exist "%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe" (
    start "" "%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe" --app="%TARGET_URL%"
    exit
)
start "" "%TARGET_URL%"
exit
