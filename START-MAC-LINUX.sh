#!/bin/bash
echo "============================================"
echo "  School Management System - STARTUP"
echo "============================================"

# Start backend
echo "[1/3] Starting Backend..."
cd backend && npm install && npm run dev &
sleep 4

# Start frontend
echo "[2/3] Starting Frontend..."
cd ../frontend && npm install && npm start &

echo ""
echo "[3/3] For AI Quiz Generation, run in a new terminal:"
echo "  ollama serve"
echo "  ollama pull gemma3   (first time only)"
echo ""
echo "============================================"
echo "  Open: http://localhost:3000"
echo "  Login: tomhanks@gmail.com / tom@123"
echo "============================================"
