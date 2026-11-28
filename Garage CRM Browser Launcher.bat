@echo off
setlocal
title Garage CRM Suite - LAN Browser Launcher
cd /d "%~dp0"

echo ======================================================
echo    Garage CRM Suite - LAN Browser Launcher
echo ======================================================
echo Starting local production server on port 8080...
echo.

set ELECTRON_RUN_AS_NODE=1

if exist "desktop-release\win-unpacked\Garage CRM Suite.exe" (
  "desktop-release\win-unpacked\Garage CRM Suite.exe" launcher\lanServer.cjs
) else if exist "Garage CRM Suite.exe" (
  "Garage CRM Suite.exe" launcher\lanServer.cjs
) else (
  node launcher\lanServer.cjs
)

pause
