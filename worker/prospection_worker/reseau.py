"""Visite de sites choisis par les appelants, sans jamais toucher au réseau interne.

L'adresse saisie sur une fiche peut être piégée : une box (192.168.1.1), ce PC (127.0.0.1), ou un nom de
domaine qui mène vers l'un d'eux. Deux contrôles, avant la visite et à chaque redirection :
- `verifier` refuse l'adresse avant toute requête ;
- `ReseauPublic` refait le contrôle au moment de la connexion et se connecte à l'adresse IP contrôlée, pour
  qu'un nom de domaine ne puisse pas changer de réponse entre les deux.
La taille lue, la durée et le nombre de redirections sont limités.
"""

from __future__ import annotations

import ipaddress
import socket
import time

import httpcore
import httpx

TAILLE_MAX = 3_000_000  # octets lus par page, une fois décompressés
DUREE_MAX = 40  # secondes par page, redirections comprises
REDIRECTIONS_MAX = 6
PORTS = {"http": 80, "https": 443}


class AdresseInterdite(httpx.HTTPError):
    """Adresse interne, ou qui n'est pas celle d'un site web public."""


def ip_publique(hote: str, port: int) -> str:
    """L'adresse IPv4 publique de cet hôte. Une seule adresse interne dans la réponse, et tout est refusé.
    IPv4 seulement : les appareils d'un réseau local ont souvent une adresse IPv6 publique."""
    if port not in PORTS.values():
        raise AdresseInterdite("Adresse refusée : ce n'est pas celle d'un site web")
    try:
        reponses = socket.getaddrinfo(hote, port, socket.AF_INET, socket.SOCK_STREAM)
    except (OSError, UnicodeError) as e:
        raise httpcore.ConnectError(f"Adresse introuvable : {hote}") from e
    ips = [str(r[4][0]) for r in reponses]
    for ip in ips:
        a = ipaddress.ip_address(ip)
        if not a.is_global or a.is_multicast or a.is_reserved:
            raise AdresseInterdite("Adresse refusée : elle mène à un réseau interne")
    return ips[0]


def verifier(url: httpx.URL) -> None:
    if url.scheme not in PORTS or not url.host:
        raise AdresseInterdite("Adresse refusée : ce n'est pas celle d'un site web")
    try:
        ip_publique(url.host, url.port or PORTS[url.scheme])
    except httpcore.ConnectError as e:
        raise httpx.ConnectError(str(e)) from e


class ReseauPublic(httpcore.NetworkBackend):
    """Ouvre les connexions, vers des adresses publiques seulement."""

    def __init__(self) -> None:
        self._reseau = httpcore.SyncBackend()

    def connect_tcp(self, host, port, timeout=None, local_address=None, socket_options=None):
        return self._reseau.connect_tcp(ip_publique(host, port), port, timeout, local_address, socket_options)

    def connect_unix_socket(self, path, timeout=None, socket_options=None):
        raise AdresseInterdite("Adresse refusée : elle mène à un réseau interne")

    def sleep(self, seconds: float) -> None:
        self._reseau.sleep(seconds)


class _Transport(httpx.HTTPTransport):
    def __init__(self) -> None:
        super().__init__()
        # httpx ne laisse pas choisir le réseau : on remplace sa réserve de connexions. D'où la version de
        # httpx bornée dans requirements.txt ; tests/test_reseau.py vérifie que ce contrôle est bien actif.
        self._pool.close()
        self._pool = httpcore.ConnectionPool(ssl_context=httpx.create_ssl_context(), network_backend=ReseauPublic())


def ouvrir(entetes: dict[str, str]) -> httpx.Client:
    # Avec un transport à nous, httpx ignore les proxys réglés sur le PC : la connexion est toujours directe.
    return httpx.Client(headers=entetes, timeout=20, follow_redirects=False, transport=_Transport())


def visiter(client: httpx.Client, url: str) -> httpx.Response:
    """Comme client.get(url) avec les redirections, mais contrôlé à chaque étape et limité en taille."""
    fin = time.monotonic() + DUREE_MAX
    try:
        requete = client.build_request("GET", url)
    except (httpx.InvalidURL, UnicodeError) as e:
        raise AdresseInterdite("Adresse refusée : elle est mal écrite") from e
    for _ in range(REDIRECTIONS_MAX + 1):
        verifier(requete.url)
        reponse = client.send(requete, stream=True)
        try:
            if reponse.next_request is None:
                return _lire(reponse, fin)
            requete = reponse.next_request
        finally:
            reponse.close()
        if time.monotonic() > fin:
            raise httpx.ReadTimeout("Site trop lent")
    raise httpx.TooManyRedirects("Trop de redirections")


def _lire(reponse: httpx.Response, fin: float) -> httpx.Response:
    """Le début de la page, jusqu'à TAILLE_MAX : assez pour l'analyse, sans remplir la mémoire."""
    corps = bytearray()
    for morceau in reponse.iter_bytes():
        corps += morceau
        if len(corps) >= TAILLE_MAX:
            break
        if time.monotonic() > fin:
            raise httpx.ReadTimeout("Site trop lent")
    entetes = [(k, v) for k, v in reponse.headers.multi_items()
               if k not in ("content-encoding", "content-length", "transfer-encoding")]
    return httpx.Response(reponse.status_code, headers=entetes, content=bytes(corps[:TAILLE_MAX]), request=reponse.request)
