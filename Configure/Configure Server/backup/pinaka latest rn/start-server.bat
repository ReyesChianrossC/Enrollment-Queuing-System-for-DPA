@echo off
setlocal enabledelayedexpansion
title File Sharing Server
color 0A

echo.
echo ========================================
echo    File Sharing Server Launcher
echo ========================================
echo.

:: Check if Node.js is installed
node --version >nul 2>&1
if %errorlevel% neq 0 (
    echo ERROR: Node.js is not installed!
    echo.
    echo Please install Node.js from: https://nodejs.org/
    echo Then run this batch file again.
    echo.
    pause
    exit /b 1
)

echo Node.js found: 
node --version
echo.

:: Check if package.json exists
if not exist "package.json" (
    echo ERROR: package.json not found!
    echo Make sure you're running this from the correct directory.
    echo.
    pause
    exit /b 1
)

:: Check if node_modules exists, if not install dependencies
if not exist "node_modules" (
    echo Installing dependencies...
    echo This may take a few moments...
    echo.
    npm install
    if %errorlevel% neq 0 (
        echo.
        echo ERROR: Failed to install dependencies!
        echo Please check your internet connection and try again.
        echo.
        pause
        exit /b 1
    )
    echo.
    echo Dependencies installed successfully!
    echo.
)

echo Starting File Sharing Server...
echo.

:: Get and display IP address
echo Getting your IP address...
for /f "tokens=2 delims=:" %%a in ('ipconfig ^| findstr /i "IPv4"') do (
    set "ip=%%a"
    set "ip=!ip: =!"
    echo Your IP address: !ip!
    echo.
    echo Server will be available at:
    echo   Local:  http://localhost:3000/home.html
    echo   Network: http://!ip!:3000/home.html
    echo.
    goto :ip_found
)

:ip_found
echo Opening Chrome browser...
echo.

:: Start Chrome in background with home.html
start "" "C:\Program Files\Google\Chrome\Application\chrome.exe" http://!ip!:3000/home.html

:: Wait a moment for Chrome to start
timeout /t 3 /nobreak >nul

echo Press Ctrl+C to stop the server
echo.
echo ========================================
echo.

:: Start the server
npm start

echo.
echo Server stopped.
pause 