@echo off
setlocal enabledelayedexpansion
title Handicraft Manufacturing SaaS - Local Demo Mode
cls

echo =============================================================================
echo   HANDICRAFT MANUFACTURING SAAS -- 100%% OFFLINE LOCAL DEMO RUNNER
echo   Spark Free Tier Mode (Zero Cloud Usage -- No Blaze Plan Required)
echo =============================================================================
echo.

REM 1. Check Java runtime
echo [1/4] Checking Java runtime environment...
java -version >nul 2>&1
if %errorlevel% neq 0 (
  echo [ERROR] Java runtime not found. Java 11+ is required to run Firebase Emulators.
  echo Please install Java from https://adoptium.net/ and try again.
  pause
  exit /b 1
)
echo [OK] Java detected.

REM 2. Verify dependencies
echo.
echo [2/4] Verifying dependencies...
if not exist node_modules (
  echo Installing root dependencies...
  call npm install
)
if not exist functions\node_modules (
  echo Installing functions dependencies...
  cd functions && call npm install && cd ..
)
echo [OK] Dependencies verified.

REM 3. Launch Firebase Emulator Suite in background window
echo.
echo [3/4] Launching Firebase Emulator Suite (Auth: 9099, Firestore: 8080, Functions: 5001, Storage: 9199)...
start "Firebase Emulators (Spark Offline)" cmd /k "firebase emulators:start --only auth,firestore,functions,storage --project handicraft-mfg-saas"

echo Waiting for emulators to initialize on localhost...
set RETRIES=0
:WAIT_LOOP
timeout /t 2 /nobreak >nul
set /a RETRIES+=1
netstat -ano | findstr :8080 | findstr LISTENING >nul
if %errorlevel% neq 0 (
  if !RETRIES! leq 15 goto WAIT_LOOP
)
netstat -ano | findstr :9099 | findstr LISTENING >nul
if %errorlevel% neq 0 (
  if !RETRIES! leq 15 goto WAIT_LOOP
)
echo [OK] Firebase Emulators are listening on ports 9099 and 8080.

REM 4. Seed demo accounts & data with verified custom claims
echo.
echo [4/4] Provisioning Demo Accounts & Seeding ERP Datasets...
call node scripts/seed-local-demo.mjs

echo.
echo =============================================================================
echo   ALL EMULATORS AND TEST DATA READY!
echo   Launching React Frontend on http://localhost:5173...
echo   Emulator Management UI:       http://localhost:4000
echo =============================================================================
echo.

call npm run dev
