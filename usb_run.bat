@echo off
:: SAFE MODE LAUNCHER - NO COMPLEX LOGIC
title Nova AI Chatbot - Safe Mode
color 0a

echo [STEP 1] Initializing...
pause

:: Change directory safely
cd /d "%~dp0"
echo [INFO] Working Directory: %CD%
pause

:: Check Node without complex blocks
echo [STEP 2] Checking for Node.js...
where node
IF ERRORLEVEL 1 GOTO NO_NODE

:: Check NPM
echo [STEP 3] Checking for NPM...
where npm
IF ERRORLEVEL 1 GOTO NO_NPM

:: Check Node Modules
echo [STEP 4] Checking dependencies...
IF NOT EXIST "node_modules" GOTO NO_MODULES

:: Check Setup
echo [STEP 5] Checking build...
IF EXIST ".next" GOTO RUN_PROD

:RUN_DEV
echo [INFO] Starting in DEVELOPMENT mode...
echo [INFO] Please wait. The first launch can take 30-60 seconds.
call npm run dev
GOTO END

:RUN_PROD
echo [INFO] Starting in PRODUCTION mode...
call npm start
GOTO END

:NO_NODE
echo [FATAL ERROR] Node.js is NOT installed.
echo You must install Node.js from nodejs.org
pause
GOTO END

:NO_NPM
echo [FATAL ERROR] NPM is NOT installed.
pause
GOTO END

:NO_MODULES
echo [FATAL ERROR] node_modules folder is missing.
echo Please run 'setup_env.bat' first!
pause
GOTO END

:END
echo.
echo [INFO] Script finished.
cmd /k
