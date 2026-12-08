#!/usr/bin/env sh
# Lance le worker de prospection (Mac, Linux). Crée .venv au premier lancement.
set -e
cd "$(dirname "$0")"
[ -f .env ] || { echo "Il manque worker/.env : copie .env.example en .env et remplis la clé secrète Supabase."; exit 1; }
[ -x .venv/bin/python ] || python3 -m venv .venv
.venv/bin/python -m pip install -q --disable-pip-version-check -r requirements.txt
PYTHONUTF8=1 PYTHONUNBUFFERED=1 exec .venv/bin/python -m prospection_worker "$@"
