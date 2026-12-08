@echo off
setlocal
title Nova AI Chatbot - Environment Setup

echo ===================================================
echo      NOVA AI CHATBOT - AUTOMATED SETUP
echo ===================================================
echo.

cd /d "%~dp0"

:: 1. Check Node
echo [1/3] Checking Node.js...
where node >nul 2>nul
if errorlevel 1 (
    echo [ERROR] Node.js is missing!
    echo Please install Node.js LTS from https://nodejs.org/
    pause
    exit /b 1
)
echo [OK] Node.js is installed.

:: 2. Environment Config
echo.
echo [2/3] Checking Configuration...
if exist ".env.local" (
    echo [OK] .env.local already exists.
) else (
    if exist ".env.local.example" (
        copy ".env.local.example" ".env.local" >nul
        echo [OK] Created .env.local from example.
    ) else (
        echo [WARN] .env.local.example missing. Skipping config creation.
    )
)

:: 3. Dependencies
echo.
echo [3/3] Installing Dependencies...
if exist "node_modules" (
    echo [OK] node_modules already exists. 
    echo      To reinstall, delete the folder and run this again.
) else (
    echo [INFO] Installing NPM packages... (This controls the AI core)
    call npm install
    if errorlevel 1 (
        echo.
        echo [ERROR] Failed to install dependencies!
        echo Check your internet connection or Node settings.
        pause
        exit /b 1
    )
    echo [OK] Dependencies installed successfully.
)

:: 4. Build (Optional - prompts user)
echo.
echo ===================================================
echo      setup COMPLETE!
echo ===================================================
echo.
echo Would you like to build the project now for faster startup?
echo (This takes 1-2 minutes but makes it faster to run)
echo.
choice /C YN /M "Build production version?"
if errorlevel 2 goto SKIP_BUILD

:BUILD
echo.
echo [INFO] Building production optimization...
call npm run build
if errorlevel 1 (
    echo [WARN] Build failed, but you can still run in Dev mode.
) else (
    echo [OK] Build complete.
)

:SKIP_BUILD
echo.
echo ===================================================
echo      READY TO LAUNCH
echo ===================================================
echo You can now use 'usb_run.bat' to start the bot.
echo.
pause
