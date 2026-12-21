// Les horaires légaux d'appel et le calcul des commissions : là où une erreur coûte cher.
import assert from "node:assert/strict";
import { test } from "node:test";
import { avecFin, bilan, cagnotte, clientsValides } from "../src/lib/commissions.ts";
import { creneauOuvert, jourOuvreDans, prochainCreneau } from "../src/lib/creneaux.ts";
import { heureDeParis } from "../src/lib/heure.ts";
import { creerBase } from "./base.mjs";

const paris = (t) => new Date(heureDeParis(t));

test("horaires d'appel : lundi au vendredi, 10 h-13 h et 14 h-20 h, jamais un jour férié", () => {
  const cas = {
    "2026-12-15T10:00": true, "2026-12-15T09:59": false, "2026-12-15T12:59": true, "2026-12-15T13:00": false,
    "2026-12-15T14:00": true, "2026-12-15T19:59": true, "2026-12-15T20:00": false,
    "2026-12-19T11:00": false, "2026-12-20T11:00": false, // samedi, dimanche
    "2026-12-25T11:00": false, "2027-03-29T11:00": false, "2027-05-06T11:00": false, // Noël, Pâques, Ascension
    "2026-07-15T10:30": true, // heure d'été
  };
  for (const [quand, attendu] of Object.entries(cas)) assert.equal(creneauOuvert(paris(quand)), attendu, quand);
  assert.equal(prochainCreneau(paris("2026-12-24T21:00")).toISOString(), paris("2026-12-28T10:00").toISOString());
  assert.equal(jourOuvreDans(1, "10:00", paris("2026-12-24T11:00")), "2026-12-28T10:00");
});

const contrat = (signe_le, resilie_le = null) => ({
  id: "x", prospect_id: "p", appelant_email: "a@test.fr", plan_nom: "Pro",
  commission_premier_mois: 120, commission_mensuelle: 25, signe_le, resilie_le,
});

test("commissions : 1er mois après 14 jours, puis chaque mois tant que le client reste", () => {
  const le = (d) => new Date(`${d}T12:00:00Z`);
  const acquis = (c, d) => bilan([c], [], le(d)).acquis;
  assert.equal(acquis(contrat("2026-01-31"), "2026-02-13"), 0);
  assert.equal(acquis(contrat("2026-01-31"), "2026-02-14"), 120);
  assert.equal(acquis(contrat("2026-01-31"), "2026-02-28"), 145); // le 31 tombe le 28 en février
  assert.equal(acquis(contrat("2026-01-31"), "2026-03-31"), 170);
  assert.equal(acquis(contrat("2026-01-31", "2026-02-05"), "2026-12-01"), 0); // rétractation
  assert.equal(acquis(contrat("2026-01-31", "2026-03-15"), "2026-12-01"), 145);
  assert.equal(clientsValides([contrat("2026-01-01"), contrat("2026-01-01", "2026-01-05")], le("2026-02-01")), 1);
});

test("commissions : 12 mois garantis par client, puis seulement si l'appelant travaille encore", () => {
  const acquis = (fin, d, resilie) => bilan(avecFin([contrat("2026-01-10", resilie)], fin), [], new Date(`${d}T12:00:00Z`)).acquis;
  const garanti = 120 + 11 * 25; // 1er mois, puis 11 mois
  assert.equal(acquis("2026-03-10", "2026-12-31"), garanti); // parti après 2 mois : payé quand même
  assert.equal(acquis("2026-03-10", "2028-01-01"), garanti); // et rien au-delà des 12 mois
  assert.equal(acquis("2027-02-10", "2028-01-01"), garanti + 2 * 25); // parti après 13 mois
  assert.equal(acquis(null, "2027-06-10"), garanti + 6 * 25); // travaille toujours avec nous
  assert.equal(acquis("2026-03-10", "2028-01-01", "2026-05-10"), 120 + 3 * 25); // le client résilie
});

test("le solde affiché et celui que la base vérifie sont les mêmes", async () => {
  const db = await creerBase();
  const jour = (n) => new Date(Date.now() - n * 86_400_000).toISOString().slice(0, 10);
  const contrats = [];
  for (let i = 0; i < 40; i++) {
    const age = (i * 37) % 700;
    const c = contrat(jour(age), i % 3 === 0 ? jour(Math.max(0, age - ((i * 11) % 200))) : null);
    contrats.push(c);
    const { rows } = await db.query("insert into prospects (nom) values ($1) returning id", [`E${i}`]);
    await db.query(
      "insert into contrats (prospect_id, appelant_email, plan_nom, commission_premier_mois, commission_mensuelle, signe_le, resilie_le) values ($1,'a@test.fr','Pro',120,25,$2,$3)",
      [rows[0].id, c.signe_le, c.resilie_le],
    );
  }
  await db.query("insert into versements (appelant_email, montant) values ('A@test.fr', 310.5)");
  await db.query("insert into demandes_versement (appelant_email, montant, numero, facture) values ('a@test.fr', 42, 'n', '{}')");
  await db.query("insert into equipe (email, nom, role) values ('a@test.fr', 'A', 'appelant') on conflict (email) do nothing");
  const soldes = [];
  for (const fin of [null, jour(30), jour(200), jour(-30)]) {
    await db.query("update equipe set fin_contrat = $1 where email = 'a@test.fr'", [fin]);
    const { rows } = await db.query("select solde_cagnotte('a@test.fr') as s, (select sum((l ->> 'acquis')::numeric) from jsonb_array_elements(detail_commissions('a@test.fr')) l) as d");
    const k = cagnotte(avecFin(contrats, fin), [{ montant: 310.5 }], [{ montant: 42, statut: "en_attente" }]);
    assert.ok(k.disponible > 0);
    assert.equal(Number(rows[0].s), k.disponible, `fin ${fin}`);
    assert.equal(Number(rows[0].d), k.acquis, `détail, fin ${fin}`);
    soldes.push(k.disponible);
  }
  assert.ok(soldes[2] < soldes[1] && soldes[1] < soldes[0]);
  assert.equal(soldes[3], soldes[0]);
});
