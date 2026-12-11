@echo off
title ANWAR AI PORTAL - PC, Mobile and Tablet Server
color 0a
cd /d "%~dp0"
cls
echo ===================================================
echo   ANWAR AI PORTAL - PORTABLE MULTI-DEVICE SERVER
echo   External Drive Folder: %~dp0
echo ===================================================
echo.
where python >nul 2>nul
if %errorlevel%==0 (
    python server.py
) else (
    powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0server.ps1"
)
pause
