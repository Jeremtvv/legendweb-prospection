"""Audit d'un site avant l'appel : lit jusqu'à 40 pages et compte ce qui ne va pas. Gratuit (ni IA, ni service
payant) et fait en moins d'une minute. Les phrases à dire au téléphone sont écrites par le site (src/lib/audit.ts).

Seuils repris de l'audit de Legend Web (workers/legendweb_workers/audit.py). En cas de doute (page protégée,
site affiché seulement par JavaScript), rien n'est compté : l'appelant ne doit jamais annoncer un faux problème.
"""

from __future__ import annotations

import re
import statistics
import time
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor
from urllib import robotparser
from urllib.parse import urldefrag, urljoin, urlsplit

import httpx

from .site import Lecteur

MAX_PAGES = 40
DUREE_MAX = 45  # secondes
PARALLELE = 4
MOTS_VIDE = 80
FICHIERS = re.compile(r"\.(?:pdf|jpe?g|png|gif|webp|svg|avif|ico|css|js|json|xml|zip|docx?|xlsx?|mp[34]|webm|ics|vcf)$", re.I)
# Pages dont le peu de texte est normal.
UTILITAIRES = re.compile(r"contact|mentions|legal|rgpd|cgv|cgu|conditions|confidentialit|privacy|cookie|panier|cart|checkout|"
                         r"commande|compte|account|login|connexion|inscription|merci|plan-du-site|sitemap|galerie|photo|"
                         r"/(?:category|categorie|tag|author|auteur)/|/page/\d+", re.I)


class LecteurAudit(Lecteur):
    """En plus du lecteur de base : titres H1, images sans texte, adresse de référence (canonical)."""

    def __init__(self) -> None:
        super().__init__()
        self.h1 = 0
        self.images = 0
        self.images_sans_alt = 0
        self.canonical: str | None = None

    def handle_starttag(self, tag, attrs):
        a = {k.lower(): (v or "") for k, v in attrs}
        if tag == "h1":
            self.h1 += 1
        elif tag == "img":
            self.images += 1
            # alt="" est voulu pour une image décorative : seule l'absence compte.
            if "alt" not in a:
                self.images_sans_alt += 1
        elif tag == "link" and "canonical" in a.get("rel", "").lower():
            self.canonical = a.get("href") or None
        super().handle_starttag(tag, attrs)


def cle(url: str) -> str:
    """Une même page écrite de plusieurs façons (www, http, barre finale) ne compte qu'une fois."""
    s = urlsplit(url)
    return s.netloc.lower().removeprefix("www.") + (s.path.rstrip("/") or "/")


def chemin(url: str) -> str:
    return urlsplit(url).path or "/"


def auditer(client: httpx.Client, accueil: str, robots: robotparser.RobotFileParser | None,
            avancer=lambda fait, total, etape: None) -> dict:
    hote = urlsplit(accueil).netloc.lower().removeprefix("www.")
    fin = time.monotonic() + DUREE_MAX

    def lire_page(url: str) -> dict | None:
        try:
            debut = time.monotonic()
            r = client.get(url)
            if r.status_code in (404, 410):
                r = client.get(url)  # confirmé une deuxième fois avant d'être compté
            ms = int((time.monotonic() - debut) * 1000)
        except (httpx.HTTPError, httpx.InvalidURL):
            return None
        page = {"url": str(r.url), "demandee": url, "code": r.status_code, "ms": ms}
        if r.status_code == 200 and "html" in r.headers.get("content-type", "html") and urlsplit(page["url"]).netloc.lower().removeprefix("www.") == hote:
            l = LecteurAudit()
            try:
                l.feed(r.text)
            except Exception:  # HTML très cassé : on garde ce qui a été lu
                pass
            page["lu"] = l
        return page

    vues, file = {cle(accueil)}, [accueil]
    pages: dict[str, dict] = {}
    introuvables: list[str] = []
    with ThreadPoolExecutor(max_workers=PARALLELE) as pool:
        faites = 0
        while file and faites < MAX_PAGES and time.monotonic() < fin:
            lot, file = file[: min(PARALLELE, MAX_PAGES - faites)], file[min(PARALLELE, MAX_PAGES - faites):]
            for page in pool.map(lire_page, lot):
                faites += 1
                if page is None:
                    continue
                if page["code"] in (404, 410):
                    introuvables.append(chemin(page["demandee"]))
                l = page.get("lu")
                if l is None:
                    continue
                pages.setdefault(cle(page["url"]), page)
                for href, _ in l.liens:
                    try:
                        u = urldefrag(urljoin(page["url"], href.strip()))[0]
                        s = urlsplit(u)
                    except ValueError:
                        continue
                    if s.scheme not in ("http", "https") or s.query or FICHIERS.search(s.path):
                        continue
                    if s.netloc.lower().removeprefix("www.") != hote or cle(u) in vues:
                        continue
                    if robots and not robots.can_fetch("*", u):
                        continue
                    vues.add(cle(u))
                    file.append(u)
            avancer(2, 4, f"Audit : {faites} page{'s' if faites > 1 else ''} lue{'s' if faites > 1 else ''}")

    def mots(p: dict) -> int:
        return len(re.findall(r"\w{2,}", " ".join(p["lu"].texte)))

    def noindex(p: dict) -> bool:
        return "noindex" in (p["lu"].metas.get("robots", "") + p["lu"].metas.get("googlebot", "")).lower()

    premiere = pages.get(cle(accueil)) or next(iter(pages.values()), None)
    resultat: dict = {
        "pages_lues": len(pages),
        "limite": bool(file),
        "introuvables": {"n": len(introuvables), "exemples": introuvables[:3]},
        "accueil_noindex": bool(premiere and noindex(premiere)),
    }
    # Site affiché par JavaScript : sans navigateur, on ne voit pas ses textes. On ne juge pas son contenu.
    if premiere is None or mots(premiere) < 50:
        return {**resultat, "peu_lisible": True}

    # Pages que Google peut montrer : ni exclues, ni variantes d'une autre page.
    utiles = []
    for p in pages.values():
        canonical = p["lu"].canonical
        if noindex(p) or (canonical and cle(urljoin(p["url"], canonical)) != cle(p["url"])):
            continue
        utiles.append(p)

    def compte(liste: list[dict]) -> dict:
        return {"n": len(liste), "exemples": [chemin(p["url"]) for p in liste[:3]]}

    par_titre: dict[str, list[dict]] = defaultdict(list)
    for p in utiles:
        if p["lu"].titre:
            par_titre[p["lu"].titre.strip().lower()].append(p)
    doubles = max((g for g in par_titre.values() if len(g) > 1), key=len, default=[])

    # Les pages légales, de contact… n'intéressent pas le client : on ne lui en parle pas.
    parlantes = [p for p in utiles if not UTILITAIRES.search(chemin(p["url"]))]

    # Texte propre à la page : mots lus moins le menu et le pied de page, estimés par la page la plus courte.
    longueurs = sorted(mots(p) for p in utiles)
    gabarit = min(longueurs[0], statistics.median(longueurs) / 2) if len(longueurs) >= 3 else 0
    vides = [p for p in parlantes if len(longueurs) >= 3 and mots(p) - gabarit < MOTS_VIDE]

    return {
        **resultat,
        "pages_jugees": len(utiles),
        "sans_titre": compte([p for p in utiles if not p["lu"].titre]),
        "meme_titre": {**compte(doubles), "titre": (doubles[0]["lu"].titre or "")[:100]} if doubles else {"n": 0, "exemples": []},
        "sans_h1": compte([p for p in parlantes if p["lu"].h1 == 0]),
        "sans_description": compte([p for p in parlantes if not (p["lu"].metas.get("description") or "").strip()]),
        "pages_vides": compte(vides),
        "images": sum(p["lu"].images for p in utiles),
        "images_sans_texte": sum(p["lu"].images_sans_alt for p in utiles),
        "temps_median_ms": round(statistics.median(p["ms"] for p in pages.values())),
    }
