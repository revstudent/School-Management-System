@echo off
echo ============================================
echo   School Management System - STARTUP
echo ============================================
echo.
echo [1/3] Starting Backend (http://localhost:5000)
start cmd /k "cd /d %~dp0backend && npm install && npm run dev"
timeout /t 5
echo.
echo [2/3] Starting Frontend (http://localhost:3000)
start cmd /k "cd /d %~dp0frontend && npm install && npm start"
echo.
echo [3/3] Make sure Ollama is running for AI Quiz:
echo   ollama serve   (in a separate terminal)
echo   ollama pull gemma3   (if not already done)
echo.
echo ============================================
echo   Open: http://localhost:3000
echo   Login: tomhanks@gmail.com / tom@123
echo ============================================
pause
