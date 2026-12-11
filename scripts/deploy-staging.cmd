@echo off
REM =============================================================================
REM Handicraft Manufacturing SaaS — Staging Deployment Script
REM Target Project: handicraft-mfg-saas-staging
REM =============================================================================

echo =============================================================================
echo   STAGING DEPLOYMENT PRE-CHECK: Handicraft Manufacturing SaaS
echo =============================================================================

REM 1. Verify project selection
call firebase use staging
if %errorlevel% neq 0 (
  echo [ERROR] Could not switch to staging project alias. Aborting.
  exit /b 1
)

REM 2. Safety check: ensure project is NOT swastikrestrobill
for /f "tokens=*" %%i in ('firebase use') do set CURRENT_PROJECT=%%i
echo Current active Firebase project: %CURRENT_PROJECT%

echo %CURRENT_PROJECT% | findstr /i "swastikrestrobill" >nul
if %errorlevel% equ 0 (
  echo [CRITICAL ERROR] Legacy restaurant project detected! Deployment aborted.
  exit /b 1
)

REM 3. Build frontend bundle for staging
echo.
echo [1/3] Building staging frontend bundle with Vite (--mode staging)...
call npm run build:staging
if %errorlevel% neq 0 (
  echo [ERROR] Staging frontend build failed. Aborting deployment.
  exit /b 1
)

REM 4. Deploy rules, indexes, functions, and hosting to Staging
echo.
echo [2/3] Deploying to Staging (firestore:rules, firestore:indexes, storage, functions, hosting)...
call firebase deploy --only firestore:rules,firestore:indexes,storage,functions,hosting
if %errorlevel% neq 0 (
  echo [ERROR] Staging deployment failed.
  exit /b 1
)

echo.
echo =============================================================================
echo   [3/3] STAGING DEPLOYMENT COMPLETED SUCCESSFULLY!
echo =============================================================================
