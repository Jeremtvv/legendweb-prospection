"""Choisir le mot de passe d'un membre de l'équipe sans passer par un email.

Lancé par mot-de-passe.bat sur le PC, avec la clé secrète du fichier .env. Le mot de passe est
tapé au clavier (il ne s'affiche pas) et envoyé directement à Supabase : il n'est écrit nulle part."""

from __future__ import annotations

import getpass
import sys

import httpx

from . import config


def main() -> int:
    if not config.SUPABASE_URL or not config.SUPABASE_SECRET:
        print("Clé Supabase absente : lance d'abord lancer.bat une fois pour la configurer.")
        return 1
    entetes = {"apikey": config.SUPABASE_SECRET, "content-type": "application/json"}
    if not config.SUPABASE_SECRET.startswith("sb_secret_"):
        entetes["authorization"] = f"Bearer {config.SUPABASE_SECRET}"
    http = httpx.Client(base_url=config.SUPABASE_URL, headers=entetes, timeout=30)

    email = input("Email du compte (par exemple celui de Kylian) : ").strip().lower()
    equipe = http.get("/rest/v1/equipe", params={"select": "email", "email": f"eq.{email}"})
    equipe.raise_for_status()
    if not equipe.json():
        print("Cette adresse ne fait pas partie de l'équipe : rien n'a été changé.")
        return 1

    while True:
        mdp = getpass.getpass("Nouveau mot de passe (8 caractères au moins, il ne s'affiche pas) : ")
        if len(mdp) < 8:
            print("Trop court : 8 caractères au moins.")
            continue
        if getpass.getpass("Le même, encore une fois : ") != mdp:
            print("Les deux ne sont pas identiques, recommence.")
            continue
        break

    # Le compte existe s'il s'est déjà connecté une fois ; sinon on le crée.
    utilisateurs = http.get("/auth/v1/admin/users", params={"page": 1, "per_page": 1000})
    utilisateurs.raise_for_status()
    trouve = next((u for u in utilisateurs.json().get("users", []) if (u.get("email") or "").lower() == email), None)
    corps = {"password": mdp, "email_confirm": True}
    if trouve:
        r = http.put(f"/auth/v1/admin/users/{trouve['id']}", json=corps)
    else:
        r = http.post("/auth/v1/admin/users", json={"email": email, **corps})
    if r.status_code >= 400:
        try:
            detail = r.json().get("msg") or r.json().get("message") or r.text
        except ValueError:
            detail = r.text
        print(f"Supabase a refusé : {detail[:200]}")
        return 1
    # Le compte est relié à la personne de l'équipe, et ses anciennes sessions sont fermées.
    lien = http.post("/rest/v1/rpc/lier_compte", json={"email_": email, "compte_": r.json()["id"]})
    if lien.status_code >= 400:
        print(f"Mot de passe enregistré, mais le compte n'a pas pu être relié à l'équipe : {lien.text[:200]}")
        return 1
    print(f"C'est fait : {email} peut se connecter au site avec ce mot de passe.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
