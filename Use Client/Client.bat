@echo off
REM Batch file to launch the Client application
REM This replaces the Client.lnk shortcut

REM Change to the working directory (relative path from current location)
cd /d "%~dp0..\Configure\Configure Client"

REM Execute the target batch file
call "launch-website.bat"

REM Keep the window open if there's an error
if errorlevel 1 pause
