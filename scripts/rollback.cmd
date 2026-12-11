@echo off
REM =============================================================================
REM Handicraft Manufacturing SaaS — Rollback & Recovery Script
REM =============================================================================

echo =============================================================================
echo   ROLLBACK UTILITY: Handicraft Manufacturing SaaS
echo =============================================================================
echo.
echo Options:
echo   1. Rollback Hosting to Previous Release (Firebase CLI)
echo   2. Re-deploy Previous Commit (Git checkout ^& deploy)
echo   3. Restore Firestore Backup
echo.

set /p OPT="Select option (1-3): "

if "%OPT%"=="1" (
  echo.
  echo To rollback hosting to a previous version:
  echo   1. Go to Firebase Console -> Hosting -> Release History
  echo   2. Locate the previous working release and click 'Rollback'
  echo   OR use: firebase hosting:clone <source-channel> <target-channel>
  echo.
)

if "%OPT%"=="2" (
  echo.
  echo Recommended git rollback procedure:
  echo   git log --oneline -n 5
  echo   git checkout <previous-tag-or-commit>
  echo   npm run build
  echo   firebase deploy --only hosting,functions
  echo.
)

if "%OPT%"=="3" (
  echo.
  echo Firestore automated backup restoration:
  echo   gcloud firestore import gs://[BUCKET_NAME]/[BACKUP_PATH]
  echo.
)
