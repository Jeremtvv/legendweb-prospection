@echo off
rem Choisir le mot de passe de connexion au site (Jerem ou Kylian), sans email.
rem Utilise la cle Supabase du fichier .env, comme le worker.
chcp 65001 >nul
cd /d "%~dp0"
if not exist ".env" (
  echo Lance d'abord lancer.bat une fois : il configure la cle Supabase.
  pause
  exit /b 1
)
if not exist ".venv\Scripts\python.exe" (
  echo Lance d'abord lancer.bat une fois : il installe Python pour le worker.
  pause
  exit /b 1
)
set PYTHONUTF8=1
".venv\Scripts\python.exe" -m prospection_worker.mot_de_passe
pause
