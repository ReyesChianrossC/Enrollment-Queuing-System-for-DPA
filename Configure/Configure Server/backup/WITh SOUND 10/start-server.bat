@echo off
title Simple File Sharing Server
color 0A

echo.
echo ========================================
echo    Simple File Sharing Server
echo ========================================
echo.
echo Starting simple Node.js server...
echo.

REM Check if Node.js is available
node --version >nul 2>&1
if %errorlevel% neq 0 (
    echo ERROR: Node.js is not installed or not in PATH
    echo Please install Node.js from https://nodejs.org/
    echo.
    pause
    exit /b 1
)

echo ✅ Node.js found
echo.

REM Check if dependencies are installed
if not exist "node_modules" (
    echo 📦 Installing dependencies...
    npm install
    if %errorlevel% neq 0 (
        echo ❌ Failed to install dependencies
        pause
        exit /b 1
    )
    echo ✅ Dependencies installed
    echo.
)

echo 🚀 Starting simple server...
echo.

REM Run the server
node server.js

echo.
echo ========================================
echo    Server Stopped
echo ========================================
echo.
pause 
echo.
pause 