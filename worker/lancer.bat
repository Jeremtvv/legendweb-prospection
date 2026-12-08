@echo off
rem Lance le worker de prospection sous Windows. Au premier lancement, crée l'environnement
rem Python (.venv) et installe les dépendances. Laisser la fenêtre ouverte pendant le travail.
chcp 65001 >nul
cd /d "%~dp0"

rem Premiere fois (ou cle encore a remplir) : demande la cle secrete Supabase et cree le fichier .env.
if not exist ".env" goto demander_cle
findstr /c:"COLLE_ICI" ".env" >nul
if errorlevel 1 goto cle_ok

:demander_cle
echo.
echo Premiere configuration : colle ta cle secrete Supabase (elle commence par sb_secret_).
echo Ou la trouver : Supabase, Project Settings, API Keys, partie Secret keys : clique sur l'oeil puis copie.
echo.
set "CLE="
set /p "CLE=Colle la cle ici (clic droit ou Ctrl+V) puis appuie sur Entree : "
if not defined CLE goto demander_cle
echo %CLE%| findstr /b /c:"sb_secret_" >nul
if errorlevel 1 (
  echo Cette cle ne commence pas par sb_secret_ : recommence.
  goto demander_cle
)
> ".env" echo SUPABASE_URL=https://rahaxeoskzkfvqakfbdl.supabase.co
>> ".env" echo SUPABASE_SECRET_KEY=%CLE%
echo Cle enregistree dans le fichier .env de ce dossier.
echo.

:cle_ok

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

echo Verification des modules Python (1 a 2 minutes la premiere fois, ne clique pas dans la fenetre)...
".venv\Scripts\python.exe" -m pip install -q --disable-pip-version-check -r requirements.txt
set PYTHONUTF8=1
set PYTHONUNBUFFERED=1
".venv\Scripts\python.exe" -m prospection_worker %*
pause
