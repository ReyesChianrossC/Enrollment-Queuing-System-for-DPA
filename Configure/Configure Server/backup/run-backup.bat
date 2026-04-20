@echo off
echo ========================================
echo           PROJECT BACKUP TOOL
echo ========================================
echo.

cd /d "%~dp0.."
echo Current directory: %CD%
echo.

echo Starting backup process...
node backup/backup.js

echo.
echo ========================================
echo Backup process completed!
echo Check the backup folder for your files.
echo ========================================
pause 