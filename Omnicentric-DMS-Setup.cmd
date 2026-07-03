@echo off
color 0B
title Omnicentric DMS - Enterprise Setup Wizard v2.4.0

cls
echo ===============================================================================
echo            OMNICENTRIC DMS - ENTERPRISE DISTRIBUTION HUB SETUP
echo ===============================================================================
echo.
echo Welcome to the Omnicentric DMS Setup Wizard (v2.4.0).
echo.
echo This wizard will install the Enterprise Desktop Application on your system:
echo   1. Application Shell: Desktop Shortcut
echo   2. Start Menu Shortcut: Microsoft Windows Start Menu
echo.

set /p INSTALL_CHOICE="Do you want to proceed with the installation? (Y/N): "
if /i "%INSTALL_CHOICE%" NEQ "Y" (
    echo.
    echo Installation cancelled by user.
    pause
    exit /b
)

echo.
echo Installing enterprise desktop runtime...
powershell -ExecutionPolicy Bypass -File "%~dp0install.ps1"

exit /b
