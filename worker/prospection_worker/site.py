"""Analyse du site d'une entreprise, pour la fiche prospect : accueil, mentions légales et contact ici, puis
l'audit d'une quarantaine de pages (audit.py).

Repris de Legend Web (workers/crawler.py et analyse.py) : liste des robots des IA, lecture de robots.txt
et des sitemaps. Le HTML est lu avec la bibliothèque standard, sans navigateur.

Ce qui est gardé : CMS, HTTPS, adapté au mobile, vitesse (PageSpeed Insights), titre et description,
données structurées, robots des IA bloqués, date du dernier contenu, emails et téléphones affichés,
agence « réalisé par », réseaux sociaux. Chaque valeur est datée et garde l'URL où elle a été lue.
"""

from __future__ import annotations

import datetime as dt
import html
import json
import os
import re
import time
from html.parser import HTMLParser
from urllib import robotparser
from urllib.parse import urljoin, urlsplit

import httpx

USER_AGENT = (
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) "
    "Chrome/131.0 Safari/537.36"
)
ENTETES = {"User-Agent": USER_AGENT, "Accept-Language": "fr-FR,fr;q=0.9,en;q=0.5"}
PAGESPEED = "https://www.googleapis.com/pagespeedonline/v5/runPagespeed"

# Robots des assistants IA et de leurs moteurs (copié de Legend Web).
ROBOTS_IA = ["GPTBot", "OAI-SearchBot", "ChatGPT-User", "ClaudeBot", "Claude-SearchBot", "Claude-User",
             "PerplexityBot", "Perplexity-User", "Google-Extended"]

# Signatures techniques dans le HTML (chemins de fichiers, attributs), jamais un simple mot : une agence
# web peut écrire « WordPress » ou « PrestaShop » dans ses textes sans les utiliser.
CMS = [
    ("WordPress", r"/wp-content/|/wp-includes/"),
    ("Shopify", r"cdn\.shopify\.com|shopify-section"),
    ("Wix", r"static\.wixstatic\.com|parastorage\.com|_wixCIDX"),
    ("Squarespace", r"static1\.squarespace\.com|squarespace-cdn\.com"),
    ("Webflow", r"data-wf-page|website-files\.com"),
    ("Jimdo", r"jimstatic\.com|jimcdn\.com"),
    ("PrestaShop", r"var prestashop\s*=|/modules/ps_"),
    ("Joomla", r"/media/jui/|/components/com_content/"),
    ("Drupal", r"/sites/default/files/|data-drupal-|Drupal\.settings"),
    ("Duda", r"multiscreensite\.com|cdn-website\.com"),
    ("Hostinger", r"zyrosite\.com|assets\.zyrosite"),
    ("GoDaddy", r"img1\.wsimg\.com"),
    ("Weebly", r"editmysite\.com"),
    ("e-monsite", r"e-monsite\.com/"),
    ("Odoo", r"data-oe-model|/web/assets/\d"),
    ("Strikingly", r"strikinglycdn\.com"),
]
# Nom des CMS dans la balise <meta name="generator">.
GENERATEURS = ["WordPress", "Shopify", "Wix", "Squarespace", "Webflow", "Jimdo", "PrestaShop", "Joomla",
               "Drupal", "Duda", "Hostinger", "Weebly", "Odoo", "Typo3", "SPIP", "Hugo", "Ghost"]

# Liens vers les réseaux (hôte exact : « wix.com » ne doit pas passer pour « x.com »).
RESEAUX = {
    "facebook": r"^https?://(?:[\w-]+\.)?facebook\.com/(?!sharer|share|dialog|plugins|tr\b)",
    "instagram": r"^https?://(?:www\.)?instagram\.com/",
    "linkedin": r"^https?://(?:[\w-]+\.)?linkedin\.com/(?:company|in|school)/",
    "pagesjaunes": r"^https?://(?:www\.)?pagesjaunes\.fr/",
    "youtube": r"^https?://(?:www\.)?youtube\.com/(?:channel|c/|user|@)",
    "tiktok": r"^https?://(?:www\.)?tiktok\.com/@",
    "x": r"^https?://(?:www\.)?(?:twitter|x)\.com/(?!share|intent|home)",
}

EMAIL = re.compile(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}")
EMAIL_IGNORE = re.compile(r"\.(?:png|jpe?g|gif|webp|svg)$|example\.|sentry|wixpress|domain\.|votre|@2x", re.I)
AGENCE = re.compile(
    r"(?:r[ée]alis[ée]e?|con[çc]ue?|cr[ée]{1,2}e?|d[ée]velopp[ée]e?|design[ée]?|propuls[ée]e?)\s+(?:avec\s+\S+\s+)?par"
    r"\s*:?\s*([A-Za-z0-9À-ÿ&'’.\- ]{2,50})",
    re.I,
)
MENTIONS = re.compile(r"mentions?[\s-]*l[ée]gales?|legal|imprint|informations?[\s-]*l[ée]gales?", re.I)
CONTACT = re.compile(r"\bcontact", re.I)


class Lecteur(HTMLParser):
    """Ce qui nous intéresse dans une page : titre, métas, liens, JSON-LD, texte visible."""

    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.titre: str | None = None
        self.metas: dict[str, str] = {}
        self.liens: list[tuple[str, str]] = []  # (href, texte du lien)
        self.jsonld: list[str] = []
        self.texte: list[str] = []
        self._pile: list[str] = []
        self._lien: list | None = None
        self._script_jsonld = False
        self._buf: list[str] = []

    def handle_starttag(self, tag, attrs):
        a = {k.lower(): (v or "") for k, v in attrs}
        if tag == "meta":
            cle = (a.get("name") or a.get("property") or "").lower()
            if cle:
                self.metas[cle] = a.get("content", "")
        elif tag == "a" and a.get("href"):
            self._lien = [a["href"], ""]
        elif tag == "script":
            self._script_jsonld = "ld+json" in a.get("type", "").lower()
            self._buf = []
        self._pile.append(tag)

    def handle_endtag(self, tag):
        if tag == "a" and self._lien is not None:
            self.liens.append((self._lien[0], self._lien[1].strip()))
            self._lien = None
        elif tag == "script" and self._script_jsonld:
            self.jsonld.append("".join(self._buf))
            self._script_jsonld = False
        while self._pile:
            if self._pile.pop() == tag:
                break

    def handle_data(self, data):
        courant = self._pile[-1] if self._pile else ""
        if courant == "title" and self.titre is None:
            self.titre = data.strip() or None
        if courant == "script":
            if self._script_jsonld:
                self._buf.append(data)
            return
        if courant in ("style", "noscript"):
            return
        if self._lien is not None:
            self._lien[1] += data
        t = data.strip()
        if t:
            self.texte.append(t)


def lire(corps: str) -> Lecteur:
    l = Lecteur()
    try:
        l.feed(corps)
    except Exception:  # HTML très cassé : on garde ce qui a été lu
        pass
    return l


def types_jsonld(blocs: list[str]) -> list[str]:
    types: list[str] = []

    def parcourir(o):
        if isinstance(o, list):
            for x in o:
                parcourir(x)
        elif isinstance(o, dict):
            t = o.get("@type")
            for x in t if isinstance(t, list) else [t]:
                if isinstance(x, str) and x not in types:
                    types.append(x)
            if "@graph" in o:
                parcourir(o["@graph"])

    for b in blocs:
        try:
            parcourir(json.loads(b))
        except ValueError:
            continue
    return types


def detecter_cms(corps: str, metas: dict[str, str]) -> str | None:
    generateur = metas.get("generator", "")
    for nom in GENERATEURS:
        if nom.lower() in generateur.lower():
            return nom
    for nom, motif in CMS:
        if re.search(motif, corps, re.I):
            return nom
    return generateur.split(" ")[0][:40] or None


def telephones(lecteur: Lecteur) -> list[str]:
    """Numéros des liens « tel: » (les plus fiables), au format français à 10 chiffres."""
    vus: list[str] = []
    for href, _ in lecteur.liens:
        if href.lower().startswith("tel:"):
            n = re.sub(r"\D", "", href)
            n = re.sub(r"^(?:0033|33)0?", "0", n)
            if re.fullmatch(r"0[1-9]\d{8}", n) and n not in vus:
                vus.append(n)
    return vus


def emails(corps: str, lecteur: Lecteur, domaine: str) -> list[str]:
    trouves: list[str] = []
    candidats = [h[7:].split("?")[0] for h, _ in lecteur.liens if h.lower().startswith("mailto:")]
    candidats += EMAIL.findall(" ".join(lecteur.texte))
    for e in candidats:
        e = html.unescape(e).strip().strip(".").lower()
        if EMAIL.fullmatch(e) and not EMAIL_IGNORE.search(e) and e not in trouves:
            trouves.append(e)
    # Les adresses du domaine du site d'abord.
    return sorted(trouves, key=lambda e: (not e.endswith("@" + domaine) and not e.endswith("." + domaine), e))[:5]


def agence(corps: str, lecteur: Lecteur, hote: str) -> dict | None:
    """Mention « réalisé par … » du pied de page (pas dans le corps du texte, souvent commercial)."""
    pied = corps[corps.lower().rfind("<footer"):] if "<footer" in corps.lower() else ""
    textes = lire(pied).texte if pied else lecteur.texte[-40:]
    m = AGENCE.search(" | ".join(textes))
    if not m:
        return None
    nom = m.group(1).strip(" .-|")
    if re.match(r"(?:une?|des|nos?|notre|vos|votre|la|le|les)\b|l[’']", nom, re.I):
        return None
    # Lien externe dont le texte correspond au nom (le site de l'agence).
    lien = None
    for href, t in lecteur.liens:
        t = t.strip().lower()
        if len(t) >= 3 and (t in nom.lower() or nom.lower() in t):
            if href.startswith("http") and urlsplit(href).netloc.lower().removeprefix("www.") != hote.removeprefix("www."):
                lien = href
                break
    return {"nom": nom[:60], "lien": lien}


def reseaux(lecteur: Lecteur) -> dict[str, str]:
    trouves: dict[str, str] = {}
    for href, _ in lecteur.liens:
        for nom, motif in RESEAUX.items():
            if nom not in trouves and re.search(motif, href, re.I):
                trouves[nom] = href.split("?")[0][:200]
    return trouves


def lire_robots(client: httpx.Client, origine: str) -> tuple[robotparser.RobotFileParser | None, list[str]]:
    try:
        r = client.get(f"{origine}/robots.txt")
    except httpx.HTTPError:
        return None, []
    if r.status_code != 200 or "html" in r.headers.get("content-type", ""):
        return None, []
    rp = robotparser.RobotFileParser()
    rp.parse(r.text.splitlines())
    return rp, re.findall(r"(?im)^\s*sitemap:\s*(\S+)", r.text)


def dernier_contenu(client: httpx.Client, sources: list[str]) -> str | None:
    """Date de modification la plus récente des sitemaps (index compris, un niveau)."""
    dates: list[str] = []
    a_lire = list(dict.fromkeys(sources))[:3]
    lus = 0
    while a_lire and lus < 8:
        source = a_lire.pop(0)
        lus += 1
        try:
            r = client.get(source)
        except httpx.HTTPError:
            continue
        if r.status_code != 200:
            continue
        texte = r.text
        dates += re.findall(r"<lastmod>\s*(\d{4}-\d{2}-\d{2})", texte)
        if "<sitemapindex" in texte:
            a_lire += re.findall(r"<loc>\s*([^<\s]+)\s*</loc>", texte)[:5]
    aujourdhui = dt.date.today().isoformat()
    dates = [d for d in dates if d <= aujourdhui]
    return max(dates) if dates else None


def vitesse(url: str) -> dict:
    """Score de performance mobile de Google PageSpeed Insights (clé facultative : PAGESPEED_KEY)."""
    params = {"url": url, "strategy": "mobile", "category": "performance"}
    cle = os.environ.get("PAGESPEED_KEY")
    if cle:
        params["key"] = cle
    for essai in range(2):
        try:
            r = httpx.get(PAGESPEED, params=params, timeout=90)
        except httpx.HTTPError as e:
            return {"erreur": f"PageSpeed injoignable ({type(e).__name__})"}
        if r.status_code == 429 and essai == 0 and cle:
            time.sleep(20)
            continue
        if r.status_code >= 400:
            if r.status_code == 429:
                return {"erreur": "Vitesse non mesurée : Google limite les mesures sans clé PageSpeed"}
            return {"erreur": f"PageSpeed : erreur {r.status_code}"}
        lh = r.json().get("lighthouseResult") or {}
        perf = ((lh.get("categories") or {}).get("performance") or {}).get("score")
        audits = lh.get("audits") or {}

        def valeur(cle_audit):
            return (audits.get(cle_audit) or {}).get("displayValue")

        return {
            "score_mobile": round(perf * 100) if perf is not None else None,
            "lcp": valeur("largest-contentful-paint"),
            "cls": valeur("cumulative-layout-shift"),
            "source": "Google PageSpeed Insights",
        }
    return {"erreur": "PageSpeed : quota dépassé"}


def lien_interne(lecteur: Lecteur, base: str, hote: str, motif: re.Pattern) -> str | None:
    for href, texte in lecteur.liens:
        if motif.search(texte) or motif.search(href):
            u = urljoin(base, href)
            if urlsplit(u).netloc.lower().removeprefix("www.") == hote.removeprefix("www.") and u.startswith("http"):
                return u.split("#")[0]
    return None


def analyser(site: str, avancer=lambda fait, total, etape: None, avec_vitesse: bool = True,
             garder=lambda resultat: None) -> dict:
    """garder : appelé dès que l'audit est prêt, sans attendre la mesure de vitesse de Google (souvent 30 s)."""
    from .audit import auditer  # ici : audit.py se sert du lecteur de ce fichier

    depart = site if re.match(r"https?://", site, re.I) else f"https://{site}"
    domaine = urlsplit(depart).netloc.lower().removeprefix("www.")
    resultat: dict = {"date": dt.datetime.now(dt.timezone.utc).isoformat(), "source": "Analyse du site", "domaine": domaine}

    with httpx.Client(headers=ENTETES, timeout=20, follow_redirects=True, verify=True) as client:
        avancer(0, 4, "Lecture de la page d'accueil")
        accueil = None
        for url in (depart, depart.replace("https://", "http://", 1), f"https://www.{domaine}"):
            try:
                debut = time.monotonic()
                accueil = client.get(url)
                resultat["temps_reponse_ms"] = int((time.monotonic() - debut) * 1000)
                break
            except httpx.ConnectError:
                continue
            except httpx.HTTPError as e:
                resultat["erreur"] = f"Site injoignable ({type(e).__name__})"
                break
        if accueil is None:
            resultat.setdefault("erreur", "Site injoignable (adresse introuvable ou serveur éteint)")
            return resultat
        final = str(accueil.url)
        resultat.update(url=final, code_http=accueil.status_code, https=final.startswith("https://"))
        if accueil.status_code >= 400:
            resultat["erreur"] = f"Le site répond par une erreur {accueil.status_code}"
            return resultat

        # Le site redirige-t-il de lui-même http vers https ?
        try:
            r_http = client.get(f"http://{urlsplit(final).netloc}/")
            resultat["redirige_vers_https"] = str(r_http.url).startswith("https://")
        except httpx.HTTPError:
            resultat["redirige_vers_https"] = None

        corps = accueil.text
        lec = lire(corps)
        hote = urlsplit(final).netloc.lower()
        origine = f"{urlsplit(final).scheme}://{hote}"
        annee_copyright = re.findall(r"(?:©|&copy;|copyright)\s*(?:\d{4}\s*[-–]\s*)?(20\d{2})", corps, re.I)
        resultat.update(
            titre=(lec.titre or "")[:200] or None,
            description=(lec.metas.get("description") or lec.metas.get("og:description") or "")[:300] or None,
            mobile="viewport" in lec.metas,
            cms=detecter_cms(corps, lec.metas),
            donnees_structurees=types_jsonld(lec.jsonld),
            annee_copyright=max(annee_copyright) if annee_copyright else None,
            reseaux=reseaux(lec),
        )

        # Mentions légales et contact : emails, téléphones, agence.
        avancer(1, 4, "Lecture des mentions légales et du contact")
        pages = {"accueil": (final, corps, lec)}
        for cle, motif in (("mentions", MENTIONS), ("contact", CONTACT)):
            u = lien_interne(lec, final, hote, motif)
            if u and u != final:
                try:
                    r = client.get(u)
                    if r.status_code == 200 and "html" in r.headers.get("content-type", "html"):
                        pages[cle] = (str(r.url), r.text, lire(r.text))
                except httpx.HTTPError:
                    pass
        resultat["pages_lues"] = [u for u, _, _ in pages.values()]

        tous_emails: list[str] = []
        tous_tel: list[str] = []
        url_tel = None
        for cle in ("mentions", "contact", "accueil"):
            if cle not in pages:
                continue
            u, c, l = pages[cle]
            for e in emails(c, l, domaine):
                if e not in tous_emails:
                    tous_emails.append(e)
            for t in telephones(l):
                if t not in tous_tel:
                    tous_tel.append(t)
                    url_tel = url_tel or u
            if "agence" not in resultat:
                a = agence(c, l, hote)
                if a:
                    resultat["agence"] = {**a, "url": u}
            for nom, lien in reseaux(l).items():
                resultat["reseaux"].setdefault(nom, lien)
        resultat["emails"] = tous_emails[:5]
        resultat["telephones"] = tous_tel[:3]
        resultat["url_telephone"] = url_tel
        if "mentions" in pages:
            resultat["url_mentions"] = pages["mentions"][0]

        avancer(2, 4, "Lecture de robots.txt et du plan du site")
        robots, sitemaps = lire_robots(client, origine)
        resultat["robots_ia_bloques"] = sorted(b for b in ROBOTS_IA if robots and not robots.can_fetch(b, f"{origine}/"))
        resultat["dernier_contenu"] = dernier_contenu(
            client, sitemaps or [f"{origine}/sitemap.xml", f"{origine}/sitemap_index.xml"])
        resultat["audit"] = auditer(client, final, robots, avancer)

    if avec_vitesse:
        garder(resultat)
        avancer(3, 4, "Mesure de la vitesse (Google PageSpeed)")
        resultat["vitesse"] = vitesse(final)
    return resultat
