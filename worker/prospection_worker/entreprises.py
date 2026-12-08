"""Recherche d'entreprises par métier et zone avec l'API Recherche d'entreprises de l'État
(https://recherche-entreprises.api.gouv.fr, gratuite, sans clé, 7 appels par seconde au plus).

Source provisoire : DataForSEO Business Listings la remplacera à l'étape 14 (même format de sortie).
"""

from __future__ import annotations

import datetime as dt
import math
import time
from typing import Callable, Iterator

import httpx

API = "https://recherche-entreprises.api.gouv.fr"
GEO = "https://geo.api.gouv.fr"
SOURCE = "API Recherche d'entreprises"
PAGES_MAX = 100  # 25 entreprises par page : 2 500 au plus par recherche
PAUSE = 0.2  # secondes entre deux appels (limite de 7 par seconde)

# Paris, Lyon et Marseille : les établissements portent le code de leur arrondissement.
ARRONDISSEMENTS = {
    "75056": [f"751{i:02d}" for i in range(1, 21)],
    "69123": [f"6938{i}" for i in range(1, 10)],
    "13055": [f"132{i:02d}" for i in range(1, 17)],
}

# Tranches d'effectif salarié de l'INSEE (NN : pas de salarié déclaré).
TAILLES = {
    "tpe": {"NN", "00", "01", "02", "03"},
    "pme": {"11", "12", "21", "22", "31"},
    "grande": {"32", "41", "42", "51", "52", "53"},
}


class ErreurApi(Exception):
    """Réponse refusée par l'API. `definitif` : inutile de réessayer (paramètres refusés)."""

    def __init__(self, message: str, definitif: bool = False) -> None:
        super().__init__(message)
        self.definitif = definitif


class Client:
    def __init__(self) -> None:
        self.http = httpx.Client(timeout=30, headers={"accept": "application/json"})
        self._dernier = 0.0

    def get(self, url: str, params: dict) -> dict:
        for essai in range(5):
            attente = PAUSE - (time.monotonic() - self._dernier)
            if attente > 0:
                time.sleep(attente)
            self._dernier = time.monotonic()
            r = self.http.get(url, params=params)
            if r.status_code == 429 or r.status_code >= 500:
                time.sleep(2 * (essai + 1))
                continue
            if r.status_code >= 400:
                raise ErreurApi(f"{nom_api(url)} : demande refusée ({r.status_code}) {r.text[:200]}", definitif=True)
            return r.json()
        raise ErreurApi(f"{nom_api(url)} indisponible ({r.status_code}), nouvel essai plus tard")


def nom_api(url: str) -> str:
    return "API Géo" if url.startswith(GEO) else SOURCE


def centre_commune(client: Client, code_insee: str) -> tuple[float, float]:
    c = client.get(f"{GEO}/communes/{code_insee}", {"fields": "centre"})
    lon, lat = c["centre"]["coordinates"]
    return lat, lon


def distance_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    r = 6371.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp, dl = p2 - p1, math.radians(lon2 - lon1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * r * math.asin(math.sqrt(a))


def _cache(texte) -> bool:
    """Donnée masquée par le registre (personne qui a demandé la non-diffusion)."""
    return "NON-DIFFUSIBLE" in str(texte or "").upper()


def _flottant(v) -> float | None:
    try:
        return float(v)
    except (TypeError, ValueError):
        return None


def chercher(recherche: dict, avancer: Callable[[int, int | None, str], None]) -> Iterator[list[dict]]:
    """Donne les entreprises trouvées, page par page, au format attendu par enregistrer_entreprises()."""
    client = Client()
    codes_naf = recherche.get("codes_naf") or []
    code = recherche["code_insee"]
    rayon = recherche.get("rayon_km") or 0
    tailles = TAILLES.get(recherche.get("taille") or "toutes")

    communes = set(ARRONDISSEMENTS.get(code, [code]))
    centre = centre_commune(client, code) if rayon else None

    if rayon and codes_naf:
        # Autour d'un point (50 km au plus).
        url = f"{API}/near_point"
        params = {"lat": centre[0], "long": centre[1], "radius": min(rayon, 50),
                  "activite_principale": ",".join(codes_naf)}
    else:
        url = f"{API}/search"
        params = {"etat_administratif": "A"}
        if codes_naf:
            params["activite_principale"] = ",".join(codes_naf)
        else:
            params["q"] = recherche["metier"]  # métier libre : recherche par mots-clés
        if rayon:
            dep = recherche.get("departement") or code[:2]
            params["departement"] = dep
        else:
            params["code_commune"] = ",".join(sorted(communes))
        if tailles:
            params["tranche_effectif_salarie"] = ",".join(sorted(tailles))

    vus: set[str] = set()
    page, total_pages = 1, 1
    while page <= min(total_pages, PAGES_MAX):
        data = client.get(url, {**params, "page": page, "per_page": 25})
        total_pages = data.get("total_pages") or 1
        avancer(page, min(total_pages, PAGES_MAX), f"Page {page} sur {min(total_pages, PAGES_MAX)}")
        paquet = []
        for res in data.get("results") or []:
            e = convertir(res, recherche, communes, centre, rayon, tailles)
            if e and e["siren"] not in vus:
                vus.add(e["siren"])
                paquet.append(e)
        yield paquet
        page += 1


def convertir(res: dict, recherche: dict, communes: set[str], centre, rayon: int, tailles) -> dict | None:
    if res.get("etat_administratif") == "C":
        return None
    # L'entreprise s'oppose à l'usage de ses données pour de la prospection : on la laisse de côté.
    if res.get("opposition_diffusion_commerciale"):
        return None
    tranche = res.get("tranche_effectif_salarie")
    if tailles and (tranche or "NN") not in tailles:
        return None

    # L'établissement dans la zone : parmi ceux qui correspondent à la recherche, puis le siège.
    candidats = [*(res.get("matching_etablissements") or []), res.get("siege") or {}]
    etab = None
    for et in candidats:
        if not et or et.get("etat_administratif") == "F":
            continue
        if rayon and centre:
            lat, lon = _flottant(et.get("latitude")), _flottant(et.get("longitude"))
            if lat is not None and lon is not None and distance_km(centre[0], centre[1], lat, lon) <= rayon:
                etab = et
                break
        elif et.get("commune") in communes:
            etab = et
            break
    if not etab:
        return None

    enseignes = [x for x in (etab.get("liste_enseignes") or []) if x and not _cache(x)]
    commercial = etab.get("nom_commercial") if not _cache(etab.get("nom_commercial")) else None
    # Enseigne d'abord (le nom que voient les clients), puis la raison sociale ; nom_complet
    # (« NOM (SIGLE) (ENSEIGNE) ») pour les entrepreneurs individuels, qui n'ont pas de raison sociale.
    nom = (enseignes[0] if enseignes else None) or commercial or res.get("nom_raison_sociale") or res.get("nom_complet")
    if not nom or not res.get("siren") or _cache(nom):
        return None

    dirigeants = []
    for d in res.get("dirigeants") or []:
        if d.get("type_dirigeant") == "personne physique":
            dirigeants.append({"nom": d.get("nom"), "prenoms": d.get("prenoms"), "qualite": d.get("qualite")})
        else:
            dirigeants.append({"denomination": d.get("denomination"), "qualite": d.get("qualite")})

    finances = res.get("finances") or {}
    derniere = max(finances) if finances else None
    complements = res.get("complements") or {}

    return {
        "siren": res["siren"],
        "siret": etab.get("siret"),
        "nom": str(nom)[:200],
        "adresse": etab.get("adresse"),
        "code_postal": etab.get("code_postal"),
        "ville": etab.get("libelle_commune"),
        "code_insee": etab.get("commune"),
        "code_naf": etab.get("activite_principale") or res.get("activite_principale"),
        "registre": {
            "source": SOURCE,
            "date": dt.date.today().isoformat(),
            "nom_complet": res.get("nom_complet"),
            "enseignes": enseignes,
            "nature_juridique": res.get("nature_juridique"),
            "date_creation": res.get("date_creation"),
            "tranche_effectif_salarie": tranche,
            "annee_tranche_effectif_salarie": res.get("annee_tranche_effectif_salarie"),
            "categorie_entreprise": res.get("categorie_entreprise"),
            "activite_principale": res.get("activite_principale"),
            "nombre_etablissements_ouverts": res.get("nombre_etablissements_ouverts"),
            "est_siege": etab.get("est_siege"),
            "latitude": _flottant(etab.get("latitude")),
            "longitude": _flottant(etab.get("longitude")),
            "dirigeants": dirigeants[:10],
            "finances": {"annee": derniere, **finances[derniere]} if derniere else None,
            "est_entrepreneur_individuel": complements.get("est_entrepreneur_individuel"),
            "est_rge": complements.get("est_rge"),
        },
    }
