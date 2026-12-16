@echo off
echo Starting WebGuard AI Services...

echo Starting Redis Docker container...
docker compose up redis -d

echo Starting Backend API (port 8000)...
start "WebGuard AI Backend" /min cmd /k "cd /d D:\webguard-ai\server && .venv\Scripts\python.exe -m uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload"

echo Starting Celery Worker...
start "WebGuard AI Celery Worker" /min cmd /k "cd /d D:\webguard-ai\server && .venv\Scripts\celery.exe -A app.tasks.celery_app worker --loglevel=info -P solo -Q audit,phishing,reports,default"

echo Starting Frontend (port 5173)...
start "WebGuard AI Frontend" /min cmd /k "cd /d D:\webguard-ai\client && npm run dev"

echo.
echo All services launched!
echo - Frontend: http://localhost:5173
echo - Backend:  http://localhost:8000
echo - API Docs: http://localhost:8000/docs
echo.
