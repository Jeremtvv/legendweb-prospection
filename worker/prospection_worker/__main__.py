"""Boucle du worker : prend une tâche dans la table `taches`, la fait, rend le résultat.
Lancement : double-clic sur worker/lancer.bat (Windows) ou ./worker/lancer.sh (Mac, Linux).
"""

from __future__ import annotations

import datetime as dt
import logging
import os
import platform
import socket
import sys
import time
import traceback

from . import config, entreprises, site
from .base import Base

log = logging.getLogger("prospection")
VERSION = "audit-1"
BATTEMENT = 30  # secondes entre deux signaux « en vie »


class Definitif(Exception):
    """Échec qui ne vaut pas un nouvel essai."""


def test(base: Base, tache: dict, avancer) -> dict:
    """Tâche de vérification : prouve que la file et le worker fonctionnent."""
    for i in range(3):
        avancer(i, 3, "Tâche test en cours")
        time.sleep(1)
    return {
        "message": "Tâche test traitée par le worker",
        "worker": socket.gethostname(),
        "python": platform.python_version(),
        "le": dt.datetime.now(dt.timezone.utc).isoformat(),
    }


def _maintenant() -> str:
    return dt.datetime.now(dt.timezone.utc).isoformat()


def recherche(base: Base, tache: dict, avancer) -> dict:
    """Cherche les entreprises d'un métier dans une zone et les range dans `prospects`."""
    lignes = base.select("recherches", id=f"eq.{tache['recherche_id']}", select="*")
    if not lignes:
        raise Definitif("Recherche supprimée")
    r = lignes[0]
    # Repart de zéro si la tâche est rejouée après un échec.
    base.modifier("recherches", {"statut": "en_cours", "erreur": None, "nb_trouves": 0, "nb_nouveaux": 0, "nb_connus": 0},
                  id=f"eq.{r['id']}")
    total = {"trouves": 0, "nouveaux": 0, "connus": 0}
    try:
        for paquet in entreprises.chercher(r, avancer):
            if not paquet:
                continue
            res = base.rpc("enregistrer_entreprises", recherche_=r["id"], entreprises=paquet) or []
            for k in total:
                total[k] += (res[0] if res else {}).get(k, 0)
    except Exception as e:
        base.modifier("recherches", {"statut": "echouee", "erreur": str(e)[:500]}, id=f"eq.{r['id']}")
        if isinstance(e, entreprises.ErreurApi) and e.definitif:
            raise Definitif(str(e)) from e
        raise
    base.modifier("recherches", {"statut": "terminee", "terminee_le": _maintenant()}, id=f"eq.{r['id']}")
    return {"message": f"{total['trouves']} entreprises trouvées, dont {total['nouveaux']} nouvelles", **total}


def analyse_site(base: Base, tache: dict, avancer) -> dict:
    """Analyse le site d'un prospect (CMS, HTTPS, mobile, vitesse, email, agence…) et range le résultat."""
    lignes = base.select("prospects", id=f"eq.{tache['prospect_id']}", select="id,domaine,donnees")
    if not lignes or not lignes[0].get("domaine"):
        raise Definitif("Plus de site sur cette fiche")
    p = lignes[0]
    saisi = (((p.get("donnees") or {}).get("saisie") or {}).get("site") or {}).get("valeur")
    # L'adresse saisie (avec son chemin) si elle correspond encore au domaine, sinon le domaine seul.
    adresse = saisi if saisi and p["domaine"] in saisi.lower() else p["domaine"]
    resultat = site.analyser(adresse, avancer, garder=lambda r: base.rpc("enregistrer_site", prospect_=p["id"], site_=r))
    base.rpc("enregistrer_site", prospect_=p["id"], site_=resultat)
    if resultat.get("erreur"):
        return {"message": resultat["erreur"]}
    return {"message": f"Site analysé : {resultat.get('cms') or 'CMS inconnu'}",
            "cms": resultat.get("cms"), "emails": len(resultat.get("emails") or [])}


ACTIONS = {"test": test, "recherche": recherche, "site": analyse_site}
TYPES = list(ACTIONS)


def executer(base: Base, tache: dict) -> None:
    def avancer(fait: int, total: int | None, etape: str) -> None:
        try:
            base.rpc("avancer_tache", tache=tache["id"], progression_={"fait": fait, "total": total, "etape": etape})
        except Exception as e:
            log.warning("avancement non enregistré : %s", e)

    log.info("tâche %s (%s)", tache["id"], tache["type"])
    try:
        resultat = ACTIONS[tache["type"]](base, tache, avancer)
        base.rpc("terminer_tache", tache=tache["id"], ok=True, resultat_=resultat)
        log.info("tâche %s terminée", tache["id"])
    except Definitif as e:
        base.rpc("terminer_tache", tache=tache["id"], ok=False, erreur_=str(e), definitif=True)
        log.warning("tâche %s abandonnée : %s", tache["id"], e)
    except Exception as e:
        log.error("tâche %s en échec : %s\n%s", tache["id"], e, traceback.format_exc())
        base.rpc("terminer_tache", tache=tache["id"], ok=False, erreur_=str(e)[:500])


def main() -> int:
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
    logging.getLogger("httpx").setLevel(logging.WARNING)
    manque = config.manquants()
    if manque:
        log.error("Il manque %s dans le fichier .env de ce dossier : ouvre-le avec le Bloc-notes et colle "
                  "ta clé secrète Supabase (sb_secret_…) à la place de COLLE_ICI_TA_CLE_SECRETE.", ", ".join(manque))
        return 1
    base = Base()
    nom = f"{socket.gethostname()}-{os.getpid()}"
    infos = {"version": VERSION, "python": platform.python_version(), "systeme": platform.system(), "types": TYPES}
    une_fois = "--une-fois" in sys.argv
    log.info("Worker %s prêt (%s). Laisse cette fenêtre ouverte ; Ctrl+C pour arrêter.", nom, ", ".join(TYPES))
    prochain_signal = 0.0
    while True:
        if time.monotonic() >= prochain_signal:
            try:
                base.rpc("signaler_worker", worker=nom, infos_=infos)
                prochain_signal = time.monotonic() + BATTEMENT
            except Exception as e:
                log.error("signal « en vie » non envoyé : %s", e)
                prochain_signal = time.monotonic() + 15
        try:
            taches = base.rpc("prendre_tache", worker=nom, types=TYPES) or []
        except Exception as e:
            log.error("file de tâches injoignable : %s", e)
            time.sleep(15)
            continue
        if taches:
            executer(base, taches[0])
            continue
        if une_fois:
            return 0
        time.sleep(3)


if __name__ == "__main__":
    try:
        sys.exit(main())
    except KeyboardInterrupt:
        log.info("Worker arrêté.")
