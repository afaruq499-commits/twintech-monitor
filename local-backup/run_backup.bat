@echo off
rem Menjalankan backup harian. Dipanggil oleh Task Scheduler.
cd /d "%~dp0"
if exist ".venv\Scripts\python.exe" (
  ".venv\Scripts\python.exe" backup.py
) else (
  python backup.py
)
exit /b %ERRORLEVEL%
