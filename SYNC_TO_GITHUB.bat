@echo off
title ANWAR AI PORTAL - Sync External Disk to Universal GitHub URL
color 0a
cd /d "%~dp0"

echo ========================================================================
echo   ANWAR AI PORTAL - 1-CLICK SYNC TO UNIVERSAL LIFETIME GITHUB URL
echo   https://mdhossain7770h.github.io/anwar-ai-portal/
echo ========================================================================
echo.

git add -A
git diff --cached --quiet
if %errorlevel% equ 0 (
    echo Everything is already up to date on GitHub!
    pause
    exit /b 0
)

git commit -m "Sync portal updates from External Hard Disk"
git push origin main
if errorlevel 1 (
    echo.
    echo [ERROR] GitHub push failed. Check internet connection or Git login.
) else (
    echo.
    echo [SUCCESS] Updated live worldwide URL:
    echo   https://mdhossain7770h.github.io/anwar-ai-portal/
)
pause
