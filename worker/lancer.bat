@echo off
rem Lance le worker de prospection sous Windows. Au premier lancement, crée l'environnement
rem Python (.venv) et installe les dépendances. Laisser la fenêtre ouverte pendant le travail.
chcp 65001 >nul
cd /d "%~dp0"

if not exist ".env" (
  echo Il manque le fichier worker\.env : copie .env.example en .env et remplis la cle secrete Supabase.
  pause
  exit /b 1
)

if not exist ".venv\Scripts\python.exe" (
  echo Premier lancement : creation de l'environnement Python...
  py -3 -m venv .venv 2>nul || python -m venv .venv
  if not exist ".venv\Scripts\python.exe" (
    echo Python 3.12 ou plus est necessaire : https://www.python.org/downloads/
    echo Pendant l'installation, coche "Add python.exe to PATH".
    pause
    exit /b 1
  )
)

".venv\Scripts\python.exe" -m pip install -q --disable-pip-version-check -r requirements.txt
set PYTHONUTF8=1
set PYTHONUNBUFFERED=1
".venv\Scripts\python.exe" -m prospection_worker %*
pause
