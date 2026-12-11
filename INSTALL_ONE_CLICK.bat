@echo off
title One-Click Setup - ANWAR AI PORTAL
color 0a
cd /d "%~dp0"

echo ==============================================================
echo   ANWAR AI PORTAL - ONE-CLICK PC AND MOBILE SETUP
echo ==============================================================
echo.
echo Creating Desktop and Start Menu shortcuts for ANWAR AI PORTAL...

powershell -NoProfile -ExecutionPolicy Bypass -Command "$workDir = (Get-Location).Path; $target = Join-Path $workDir 'RUN_SERVER_AND_APP.bat'; $ws = New-Object -ComObject WScript.Shell; $desktop = [Environment]::GetFolderPath('Desktop'); $startMenu = [Environment]::GetFolderPath('Programs'); foreach($dir in @($desktop, $startMenu)){ $lnkPath = Join-Path $dir 'ANWAR AI PORTAL.lnk'; $s = $ws.CreateShortcut($lnkPath); $s.TargetPath = $target; $s.WorkingDirectory = $workDir; $s.Description = 'ANWAR AI PORTAL - Online, Offline and Mobile'; $s.IconLocation = ($env:SystemRoot + '\System32\SHELL32.dll,220'); $s.Save(); }; Write-Host '  [OK] Desktop and Start Menu shortcuts created!' -ForegroundColor Green"

echo Configuring Windows Firewall (Private + Public Wi-Fi/Hotspot) for Mobile access...
netsh advfirewall firewall delete rule name="ANWAR AI PORTAL 8080" >nul 2>nul
netsh advfirewall firewall add rule name="ANWAR AI PORTAL 8080" dir=in action=allow protocol=TCP localport=8080,8081,8888,9090 profile=any >nul 2>nul
netsh http add urlacl url=http://*:8080/ user=Everyone >nul 2>nul
netsh http add urlacl url=http://*:8081/ user=Everyone >nul 2>nul

echo.
echo ==============================================================
echo   INSTALLATION COMPLETE! Starting ANWAR AI PORTAL...
echo ==============================================================
timeout /t 1 >nul
call "%~dp0RUN_SERVER_AND_APP.bat"
exit
