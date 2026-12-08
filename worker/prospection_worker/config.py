"""Réglages lus dans l'environnement, ou à défaut dans worker/.env."""

from __future__ import annotations

import os
from pathlib import Path

DOSSIER = Path(__file__).resolve().parents[1]


def _charger_env() -> None:
    fichier = Path(os.environ.get("WORKER_ENV_FILE", DOSSIER / ".env"))
    if not fichier.exists():
        return
    for ligne in fichier.read_text(encoding="utf-8-sig").splitlines():
        ligne = ligne.strip()
        if not ligne or ligne.startswith("#") or "=" not in ligne:
            continue
        cle, valeur = ligne.split("=", 1)
        os.environ.setdefault(cle.strip(), valeur.strip().strip('"').strip("'"))


_charger_env()

SUPABASE_URL = (os.environ.get("SUPABASE_URL") or os.environ.get("NEXT_PUBLIC_SUPABASE_URL", "")).rstrip("/")
SUPABASE_SECRET = os.environ.get("SUPABASE_SECRET_KEY") or os.environ.get("SUPABASE_SERVICE_ROLE_KEY", "")


def _vide(valeur: str) -> bool:
    # Valeurs d'exemple laissées telles quelles dans .env : comme si rien n'était rempli.
    return not valeur or "COLLE_ICI" in valeur or "xxxxxxxx" in valeur


def manquants() -> list[str]:
    return [nom for nom, valeur in (("SUPABASE_URL", SUPABASE_URL), ("SUPABASE_SECRET_KEY", SUPABASE_SECRET)) if _vide(valeur)]
