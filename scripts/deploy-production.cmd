@echo off
REM =============================================================================
REM Handicraft Manufacturing SaaS — Production Deployment Script
REM Target Project: handicraft-mfg-saas
REM =============================================================================

echo =============================================================================
echo   PRODUCTION DEPLOYMENT GATE: Handicraft Manufacturing SaaS
echo =============================================================================
echo.
echo WARNING: You are about to deploy to the LIVE PRODUCTION environment!
echo Target Project: handicraft-mfg-saas
echo.

set /p CONFIRM="Type 'DEPLOY-PROD' to proceed: "
if not "%CONFIRM%"=="DEPLOY-PROD" (
  echo Deployment cancelled by user.
  exit /b 0
)

call firebase use production
if %errorlevel% neq 0 (
  echo [ERROR] Could not switch to production project alias. Aborting.
  exit /b 1
)

for /f "tokens=*" %%i in ('firebase use') do set CURRENT_PROJECT=%%i
echo %CURRENT_PROJECT% | findstr /i "swastikrestrobill" >nul
if %errorlevel% equ 0 (
  echo [CRITICAL ERROR] Legacy restaurant project detected! Deployment aborted.
  exit /b 1
)

echo.
echo [1/3] Building production bundle...
call npm run build
if %errorlevel% neq 0 (
  echo [ERROR] Build failed. Aborting.
  exit /b 1
)

echo.
echo [2/3] Deploying to Production (rules, indexes, functions, hosting)...
call firebase deploy --only firestore:rules,firestore:indexes,storage,functions,hosting
if %errorlevel% neq 0 (
  echo [ERROR] Production deployment encountered an error.
  exit /b 1
)

echo.
echo =============================================================================
echo   [3/3] PRODUCTION DEPLOYMENT COMPLETED!
echo =============================================================================
