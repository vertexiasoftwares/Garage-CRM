@echo off
setlocal
title Vertexia Garage CRM - Browser Launcher
cd /d "%~dp0"

echo ======================================================
echo    Vertexia Garage CRM - Browser Launcher
echo ======================================================
echo Starting browser production server on port 8080...
echo.

where node >nul 2>nul
if %ERRORLEVEL%==0 (
  node launcher\lanServer.cjs
) else (
  set ELECTRON_RUN_AS_NODE=1
  if exist "desktop-release\win-unpacked\Garage CRM Suite.exe" (
    "desktop-release\win-unpacked\Garage CRM Suite.exe" launcher\lanServer.cjs
  ) else if exist "Garage CRM Suite.exe" (
    "Garage CRM Suite.exe" launcher\lanServer.cjs
  ) else (
    echo Node.js not found. Please install Node.js to run browser mode.
  )
)

pause
