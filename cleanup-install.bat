@echo off
REM GOODTV Cleanup and Reinstall Script

echo 🧹 Cleaning up old dependencies...
cd /d "%~dp0"

if exist node_modules (
    echo Removing node_modules...
    rmdir /s /q node_modules
    echo ✅ node_modules removed
) else (
    echo ℹ️  node_modules not found
)

if exist package-lock.json (
    echo Removing package-lock.json...
    del package-lock.json
    echo ✅ package-lock.json removed
)

echo.
echo 📦 Installing fresh dependencies...
call npm install

if %errorlevel% equ 0 (
    echo.
    echo ✅ Installation complete!
    echo.
    echo 🚀 Starting GOODTV server...
    echo.
    call npm start
) else (
    echo.
    echo ❌ Installation failed. Check errors above.
    pause
)
