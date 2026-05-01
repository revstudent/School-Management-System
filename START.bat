@echo off
title School Management System
echo.
echo  ============================================
echo   School Management System - Starting
echo  ============================================
echo.
node --version >nul 2>&1
if %errorlevel% neq 0 (
  echo [ERROR] Node.js not found! Download from https://nodejs.org
  pause & exit /b
)
curl -s http://localhost:11434/api/tags >nul 2>&1
if %errorlevel% equ 0 (echo [OK] Ollama running - Gemma AI enabled) else (
  echo [WARN] Ollama not running - AI disabled
  echo        Enable: open terminal, run:  ollama serve
  echo                open another terminal, run: ollama pull gemma3
)
if not exist backend\node_modules (
  echo [INFO] Installing backend packages...
  cd backend && npm install && cd ..
)
if not exist frontend\node_modules (
  echo [INFO] Installing frontend packages...
  cd frontend && npm install && cd ..
)
echo.
echo [INFO] Starting backend on port 5000...
start "SchoolMS-Backend" cmd /k "cd backend && node server.js"
timeout /t 3 /nobreak >nul
echo [INFO] Starting frontend on port 3000...
start "SchoolMS-Frontend" cmd /k "cd frontend && npm start"
echo.
echo  Open http://localhost:3000 in your browser
echo  Login: tomhanks@gmail.com / tom@123 (Teacher)
echo.
pause
