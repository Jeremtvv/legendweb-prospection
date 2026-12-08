"""Accès à la base par l'API REST de Supabase, avec la clé secrète (ignore la RLS). Copié de Legend Web."""

from __future__ import annotations

from typing import Any

import httpx

from . import config


class Base:
    def __init__(self) -> None:
        cle = config.SUPABASE_SECRET
        entetes = {"apikey": cle, "content-type": "application/json"}
        # Les anciennes clés (JWT) passent aussi en Authorization ; les nouvelles « sb_secret_ » non.
        if not cle.startswith("sb_secret_"):
            entetes["authorization"] = f"Bearer {cle}"
        self.http = httpx.Client(base_url=f"{config.SUPABASE_URL}/rest/v1", headers=entetes, timeout=60)

    def rpc(self, fonction: str, **args: Any) -> Any:
        r = self.http.post(f"/rpc/{fonction}", json=args)
        if r.status_code >= 400:
            raise RuntimeError(f"Supabase {fonction} : {r.status_code} {r.text[:300]}")
        return r.json() if r.content else None

    def select(self, table: str, **filtres: str) -> list[dict]:
        r = self.http.get(f"/{table}", params=filtres)
        r.raise_for_status()
        return r.json()

    def inserer(self, table: str, lignes: list[dict] | dict, *, retour: bool = False) -> list[dict]:
        r = self.http.post(f"/{table}", json=lignes, headers={"prefer": "return=representation" if retour else "return=minimal"})
        if r.status_code >= 400:
            raise RuntimeError(f"Supabase insert {table} : {r.status_code} {r.text[:300]}")
        return r.json() if retour else []

    def modifier(self, table: str, valeurs: dict, **filtres: str) -> None:
        r = self.http.patch(f"/{table}", json=valeurs, params=filtres, headers={"prefer": "return=minimal"})
        if r.status_code >= 400:
            raise RuntimeError(f"Supabase update {table} : {r.status_code} {r.text[:300]}")
