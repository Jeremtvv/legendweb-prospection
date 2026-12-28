"""Le robot ne visite jamais le réseau interne. Lancer depuis worker/ : python -m unittest discover tests"""

import http.server
import socket
import sys
import threading
import unittest
from pathlib import Path
from unittest import mock

import httpx

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from prospection_worker import reseau, site  # noqa: E402


def reponse_dns(*ips):
    return [(socket.AF_INET, socket.SOCK_STREAM, 6, "", (ip, 80)) for ip in ips]


class Page(http.server.BaseHTTPRequestHandler):
    vues: list[str] = []

    def do_GET(self):
        Page.vues.append(self.path)
        if self.path == "/vers-interne":
            self.send_response(302)
            self.send_header("Location", "http://192.168.1.1/admin")
            self.end_headers()
        elif self.path == "/boucle":
            self.send_response(302)
            self.send_header("Location", "/boucle")
            self.end_headers()
        elif self.path == "/enorme":
            self.send_response(200)
            self.end_headers()
            try:
                for _ in range(200):
                    self.wfile.write(b"x" * 100_000)
            except OSError:
                pass
        else:
            self.send_response(200)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.end_headers()
            self.wfile.write("<title>Boulangerie Été</title>".encode())

    def log_message(self, *a):
        pass


class Adresses(unittest.TestCase):
    def test_adresses_internes_refusees(self):
        for hote in ("127.0.0.1", "localhost", "10.0.0.5", "172.16.3.4", "192.168.1.1", "169.254.169.254", "0.0.0.0",
                     "100.64.0.1", "224.0.0.1", "2130706433", "0x7f000001", "127.1"):
            with self.subTest(hote), reseau.ouvrir({}) as client, self.assertRaises((reseau.AdresseInterdite, httpx.ConnectError)):
                reseau.visiter(client, f"http://{hote}/")

    def test_ipv6_ports_et_protocoles_refuses(self):
        for url in ("http://[::1]/", "http://[::ffff:127.0.0.1]/", "http://93.184.215.14:8080/", "ftp://93.184.215.14/", "file:///etc/passwd"):
            with self.subTest(url), reseau.ouvrir({}) as client, self.assertRaises((reseau.AdresseInterdite, httpx.ConnectError)):
                reseau.visiter(client, url)

    def test_un_domaine_qui_mene_au_reseau_interne(self):
        for ips in (["192.168.1.1"], ["93.184.215.14", "127.0.0.1"]):
            with mock.patch.object(reseau.socket, "getaddrinfo", return_value=reponse_dns(*ips)):
                r = site.analyser("piege.example", avec_vitesse=False)
            self.assertIn("réseau interne", r["erreur"])
            self.assertNotIn("titre", r)

    def test_le_domaine_change_de_reponse_entre_le_controle_et_la_connexion(self):
        reponses = [reponse_dns("93.184.215.14"), reponse_dns("127.0.0.1")]
        with mock.patch.object(reseau.socket, "getaddrinfo", side_effect=reponses), reseau.ouvrir({}) as client:
            with self.assertRaises(reseau.AdresseInterdite):
                reseau.visiter(client, "http://piege.example/")


class Visites(unittest.TestCase):
    """Un faux site public : le nom « site.example » passe le contrôle, puis mène au serveur de test."""

    def setUp(self):
        Page.vues = []
        self.serveur = http.server.ThreadingHTTPServer(("127.0.0.1", 0), Page)
        threading.Thread(target=self.serveur.serve_forever, daemon=True).start()
        port = self.serveur.server_port
        vrai = reseau.ip_publique
        connecter = reseau.httpcore.SyncBackend.connect_tcp
        for cible in (
            mock.patch.object(reseau, "ip_publique", lambda h, p: "93.184.215.14" if h == "site.example" else vrai(h, p)),
            mock.patch.object(reseau.httpcore.SyncBackend, "connect_tcp",
                              lambda s, h, p, *a: connecter(s, "127.0.0.1", port, *a)),
        ):
            cible.start()
            self.addCleanup(cible.stop)
        self.addCleanup(self.serveur.server_close)
        self.addCleanup(self.serveur.shutdown)
        self.client = reseau.ouvrir(site.ENTETES)
        self.addCleanup(self.client.close)

    def test_une_page_normale_est_lue(self):
        r = reseau.visiter(self.client, "http://site.example/")
        self.assertEqual((r.status_code, site.lire(r.text).titre), (200, "Boulangerie Été"))

    def test_une_redirection_vers_l_interieur_est_refusee(self):
        with self.assertRaises(reseau.AdresseInterdite):
            reseau.visiter(self.client, "http://site.example/vers-interne")
        self.assertEqual(Page.vues, ["/vers-interne"])

    def test_les_redirections_sont_limitees(self):
        with self.assertRaises(httpx.TooManyRedirects):
            reseau.visiter(self.client, "http://site.example/boucle")

    def test_la_taille_est_limitee(self):
        r = reseau.visiter(self.client, "http://site.example/enorme")
        self.assertEqual(len(r.content), reseau.TAILLE_MAX)


if __name__ == "__main__":
    unittest.main()
