"""Audit d'un petit site fictif servi en local : python -m unittest test_audit (dans worker/)."""

import threading
import unittest
from http.server import BaseHTTPRequestHandler, HTTPServer

import httpx

from prospection_worker.audit import auditer

TEXTE = "<p>" + "Nous réparons vos fuites et chaudières dans toute la ville. " * 40 + "</p>"


def page(titre="", corps=TEXTE, tete=""):
    return f"<html><head><title>{titre}</title>{tete}</head><body><nav>Accueil Services Contact</nav>{corps}</body></html>"


DESC = '<meta name="description" content="Plombier">'
PAGES = {
    "/": page("Plombier Durand", "<h1>Plombier</h1>" + TEXTE + '<img src=a><img src=b alt=""><a href="/a">a</a><a href="/a/">a</a>'
              '<a href="/b">b</a><a href="/vide">v</a><a href="/perdue">p</a><a href="/protegee">x</a><a href="/doc.pdf">d</a>'
              '<a href="/cache">c</a><a href="/variante">v</a><a href="/contact">c</a><a href="https://ailleurs.test/">e</a>', DESC),
    "/a": page("Nos services", "<h1>A</h1>" + TEXTE, DESC),
    "/a/": page("Nos services", "<h1>A</h1>" + TEXTE, DESC),
    "/b": page("Nos services", TEXTE),
    "/vide": page("Escaliers", "<h1>Escaliers</h1><p>Bientôt.</p>", DESC),
    "/contact": page("Contact", "<h1>Contact</h1><p>Appelez.</p>", DESC),
    "/cache": page("", "", '<meta name="robots" content="noindex">'),
    "/variante": page("Nos services", TEXTE, '<link rel="canonical" href="/a">'),
}


class Site(BaseHTTPRequestHandler):
    def do_GET(self):
        code = 403 if self.path == "/protegee" else 200 if self.path in PAGES else 404
        self.send_response(code)
        self.send_header("content-type", "text/html; charset=utf-8")
        self.end_headers()
        self.wfile.write(PAGES.get(self.path, "erreur").encode())

    def log_message(self, *a):
        pass


class TestAudit(unittest.TestCase):
    def auditer(self, chemin="/"):
        serveur = HTTPServer(("127.0.0.1", 0), Site)
        threading.Thread(target=serveur.serve_forever, daemon=True).start()
        try:
            with httpx.Client(follow_redirects=True, timeout=5) as client:
                return auditer(client, f"http://127.0.0.1:{serveur.server_port}{chemin}", None)
        finally:
            serveur.shutdown()
            serveur.server_close()

    def test_compte_ce_qui_ne_va_pas(self):
        r = self.auditer()
        self.assertEqual(r["introuvables"], {"n": 1, "exemples": ["/perdue"]})  # la page protégée (403) ne compte pas
        self.assertEqual(r["meme_titre"]["n"], 2)  # /a et /b ; ni /a/ ni la variante
        self.assertEqual(r["sans_h1"], {"n": 1, "exemples": ["/b"]})
        self.assertEqual(r["sans_description"], {"n": 1, "exemples": ["/b"]})
        self.assertEqual(r["pages_vides"], {"n": 1, "exemples": ["/vide"]})  # ni contact, ni page exclue de Google
        self.assertEqual(r["sans_titre"]["n"], 0)
        self.assertEqual(r["images_sans_texte"], 1)
        self.assertFalse(r["accueil_noindex"])

    def test_site_sans_texte_lisible_non_juge(self):
        r = self.auditer("/cache")
        self.assertTrue(r["peu_lisible"])
        self.assertNotIn("sans_titre", r)


if __name__ == "__main__":
    unittest.main()
