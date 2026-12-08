@echo off
:: FINAL SAFE LAUNCHER
:: This script is designed to be absolutely crash-proof.
title Nova AI Chatbot - FINAL LAUNCHER
color 0b

echo ===================================================
echo      NOVA AI CHATBOT - FINAL DIAGNOSTIC RUN
echo ===================================================
echo.
echo [STEP 1] Starting script...
echo Current Directory: %CD%
pause

:: Change directory to script location
cd /d "%~dp0"
echo [STEP 2] Switched to script directory: %CD%
pause

:: Check Node
echo [STEP 3] Checking Node.js...
where node
IF ERRORLEVEL 1 GOTO NO_NODE
echo [OK] Node found.

:: Check NPM
echo [STEP 4] Checking NPM...
where npm
IF ERRORLEVEL 1 GOTO NO_NPM
echo [OK] NPM found.

:: Check Modules
echo [STEP 5] Checking project files...
IF NOT EXIST "node_modules" GOTO NO_MODULES
echo [OK] Dependencies found.

:: Check Build
echo [STEP 6] Checking for production build...
IF EXIST ".next" GOTO RUN_PROD
echo [INFO] No build found. Will run in DEV mode.

:RUN_DEV
echo.
echo [INFO] STARTING IN DEVELOPMENT MODE
echo [INFO] This might take 1 minute to start.
echo [INFO] Please keep this window open.
echo.
call npm run dev
IF ERRORLEVEL 1 GOTO CRASHED
GOTO END

:RUN_PROD
echo.
echo [INFO] STARTING IN PRODUCTION MODE
echo [INFO] Optimized for performance.
echo.
call npm start
IF ERRORLEVEL 1 GOTO CRASHED
GOTO END

:NO_NODE
echo.
echo [FATAL ERROR] Node.js is missing!
echo You cannot run this app without Node.js.
pause
GOTO END

:NO_NPM
echo.
echo [FATAL ERROR] NPM is missing!
pause
GOTO END

:NO_MODULES
echo.
echo [FATAL ERROR] node_modules folder is missing!
echo Please run 'setup_env.bat' first.
pause
GOTO END

:CRASHED
echo.
echo [CRITICAL FAILURE] The application crashed.
echo Read the error logs above.
pause
GOTO END

:END
echo.
echo [INFO] Session ended.
cmd /k
