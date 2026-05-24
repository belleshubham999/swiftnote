@echo off
REM SwiftNote Development Server Restart Script
REM This script kills all Node and Electron processes and restarts the dev server

echo.
echo ====================================
echo SwiftNote Dev Server Restart
echo ====================================
echo.

echo [1/4] Killing Electron processes...
taskkill /F /IM electron.exe 2>nul
if %ERRORLEVEL% equ 0 (
    echo       ✓ Electron killed
) else (
    echo       (No Electron running)
)

echo.
echo [2/4] Killing Node processes...
taskkill /F /IM node.exe 2>nul
if %ERRORLEVEL% equ 0 (
    echo       ✓ Node killed
) else (
    echo       (No Node running)
)

echo.
echo [3/4] Waiting 2 seconds...
timeout /t 2 /nobreak

echo.
echo [4/4] Starting dev server...
echo       npm run dev
echo.
echo ====================================
echo Press Ctrl+C to stop the dev server
echo ====================================
echo.

npm run dev

pause
