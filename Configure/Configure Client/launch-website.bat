@echo off
setlocal enabledelayedexpansion

REM Read IP address from the text file
set "ip_file=%~dp0ip-address.txt"
set "ip_address="

REM Check if the IP file exists
if not exist "%ip_file%" (
    echo Error: ip-address.txt file not found!
    echo Please create the file with the IP address.
    pause
    exit /b 1
)

REM Read the IP address from the file (first line only)
for /f "usebackq delims=" %%i in ("%ip_file%") do (
    set "ip_address=%%i"
    goto :found_ip
)

:found_ip
REM Remove any trailing spaces or carriage returns
set "ip_address=!ip_address: =!"

REM Check if IP address was read successfully
if "!ip_address!"=="" (
    echo Error: Could not read IP address from ip-address.txt
    echo Please ensure the file contains a valid IP address.
    pause
    exit /b 1
)

REM Construct the full URL with port 3000
set "url=http://!ip_address!:3000"

echo Launching website: !url!

REM Launch the website in the default browser
start "" "!url!"

REM Wait a moment for the browser to start
timeout /t 1 /nobreak >nul

REM Exit the batch file (it will close itself)
exit
