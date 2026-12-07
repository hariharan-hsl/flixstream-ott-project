@echo off
echo ============================================
echo   FlixStream - Full Stack Startup
echo ============================================
echo.
echo One-time setup (if not done yet):
echo   1. Copy server\.env.example to server\.env and fill values
echo      (MongoDB URI, SESSION_SECRET, Razorpay keys, ADMIN_*).
echo   2. Run:  cd server ^&^& npm install ^&^& npm run seed
echo.

echo [1/2] Starting Backend Server (port 5000)...
start "FlixStream Backend" cmd /k "cd /d %~dp0server && npm run dev"

timeout /t 3 /nobreak > nul

echo [2/2] Starting Frontend (port 5173)...
start "FlixStream Frontend" cmd /k "cd /d %~dp0frontend && npm run dev"

echo.
echo ============================================
echo   Both servers are starting...
echo   Frontend : http://localhost:5173
echo   Backend  : http://localhost:5000
echo   Admin    : http://localhost:5173/admin
echo ============================================
echo.
echo Admin login uses ADMIN_EMAIL / ADMIN_PASSWORD from server\.env
echo (created by `npm run seed` in the server folder). Never commit
echo server\.env — it contains your Razorpay secret and DB password.
echo.
pause
