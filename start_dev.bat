@echo off
title Masaku AI - Developer Mode (Vite Dev + Backend)
color 0E

echo ===================================================================
echo               MASAKU AI - DEVELOPER MODE (HOT RELOAD)
echo ===================================================================
echo.

echo Menjalankan Backend YOLOv8 di window terpisah...
if exist ".venv\Scripts\python.exe" (
    start "Masaku Backend API" cmd /k ".venv\Scripts\python.exe backend\server.py"
) else (
    start "Masaku Backend API" cmd /k "python backend\server.py"
)

echo Menjalankan Vite Frontend Dev Server...
start http://localhost:5173
npm run dev

pause
