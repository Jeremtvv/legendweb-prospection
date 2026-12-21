// Les phrases que l'appelant lit au client : seulement ce que l'audit a vu, sans rien inventer.
import assert from "node:assert/strict";
import { test } from "node:test";
import { etatAudit, pointsAudit } from "../src/lib/audit.ts";

const SAIN = {
  https: true, mobile: true, titre: "Plombier à Bordeaux", description: "Dépannage", donnees_structurees: ["Plumber"],
  robots_ia_bloques: [], vitesse: { score_mobile: 95 },
  audit: { pages_lues: 12, introuvables: { n: 0, exemples: [] }, meme_titre: { n: 0, exemples: [] }, images_sans_texte: 0 },
};
const titres = (s) => pointsAudit(s).map((p) => p.titre);

test("un site sain, illisible ou pas encore lu ne donne aucun point", () => {
  assert.deepEqual(pointsAudit(SAIN), []);
  assert.deepEqual(pointsAudit({ erreur: "Site injoignable", https: false }), []);
  assert.deepEqual(pointsAudit(undefined), []);
});

test("chaque problème vu devient une phrase avec son chiffre et son exemple", () => {
  const p = pointsAudit({
    ...SAIN, https: false, robots_ia_bloques: ["ClaudeBot", "GPTBot"], vitesse: { score_mobile: 31, lcp: "8.2\u00a0s" },
    audit: { pages_lues: 20, introuvables: { n: 3, exemples: ["/", "/devis"] }, sans_description: { n: 1, exemples: ["/"] } },
  });
  const dit = p.map((x) => x.aDire).join("\n");
  assert.match(dit, /3 pages qui n'existent plus, par exemple « \/devis »/);
  assert.match(dit, /\(Claude, ChatGPT\)/);
  assert.match(dit, /31 sur 100 .* met 8,2 secondes à s'afficher/);
  assert.match(dit, /Une de vos pages n'a pas le petit texte/);
  assert.equal(p[0].titre, "Site non sécurisé");
});

test("les phrases ne vendent rien et ne promettent rien", () => {
  const n = { n: 9, exemples: ["/a"] };
  const tout = pointsAudit({
    https: false, mobile: false, robots_ia_bloques: ["GPTBot"], donnees_structurees: [], titre: "x", vitesse: { score_mobile: 60 },
    audit: { pages_lues: 40, accueil_noindex: true, introuvables: n, sans_titre: n, meme_titre: { ...n, titre: "Accueil" }, sans_h1: n, sans_description: n, pages_vides: n, images_sans_texte: 50 },
  });
  assert.equal(tout.length, 13);
  for (const { aDire } of tout) assert.doesNotMatch(aDire, /€|forfait|abonnement|premi(er|ère) (place|position)|garanti|il faut|Legend Web/i);
});

test("les textes d'un site affiché par JavaScript ne sont pas jugés", () => {
  assert.deepEqual(titres({ ...SAIN, titre: null, donnees_structurees: [], audit: { pages_lues: 1, peu_lisible: true } }), []);
});

test("la liste du jour dit si l'audit est prêt", () => {
  assert.equal(etatAudit({ domaine: null, site: null }).etat, "sans_site");
  assert.equal(etatAudit({ domaine: "a.fr", site: null }).etat, "a_faire");
  assert.equal(etatAudit({ domaine: "a.fr", site: { erreur: "x" } }).etat, "illisible");
  assert.equal(etatAudit({ domaine: "a.fr", site: SAIN }).etat, "rien_vu");
  assert.equal(etatAudit({ domaine: "a.fr", site: { ...SAIN, audit: undefined } }).etat, "a_faire");
  assert.equal(etatAudit({ domaine: "a.fr", site: { ...SAIN, https: false } }).texte, "Audit prêt · 1 point");
});
