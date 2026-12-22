// Les emails de prospection : jamais deux fois à la même adresse, et rien pour les appelants.
import assert from "node:assert/strict";
import { before, test } from "node:test";
import { commeMembre, commeVisiteur, creerBase } from "./base.mjs";

const ADMIN = { id: "00000000-0000-4000-8000-000000000001", email: "admin@test.fr" };
const ANNA = { id: "00000000-0000-4000-8000-000000000002", email: "anna@test.fr" };

let db;
const comme = (qui, q, p) => commeMembre(db, qui, q, p);
const ajouter = async (email, texte = "Bonjour", qui = ADMIN) =>
  (await comme(qui, "insert into emails_prospection (destinataire, email, sujet, texte) values ('Léa', $1, 'Objet', $2) returning id", [email, texte]))[0].id;
const reserver = async (id, qui = ADMIN) => (await comme(qui, "select reserver_email($1) as r", [id]))[0].r;
const terminer = (id, parti, erreur = null) => comme(ADMIN, "select terminer_email($1, $2, $3)", [id, parti, erreur]);
const ligne = async (id) => (await db.query("select * from emails_prospection where id = $1", [id])).rows[0];

before(async () => {
  db = await creerBase();
  for (const m of [ADMIN, ANNA]) await db.query("insert into auth.users (id, email) values ($1, $2)", [m.id, m.email]);
  await db.query("delete from equipe");
  await db.query("insert into equipe (email, nom, role) values ($1,'Admin','admin'), ($2,'Anna','appelant')", [ADMIN.email, ANNA.email]);
});

test("un email parti ne se renvoie pas, ne se modifie pas et ne se supprime pas", async () => {
  const id = await ajouter("lea@studio.fr");
  assert.equal(await reserver(id), "ok");
  assert.equal(await reserver(id), "absent"); // deux clics
  await terminer(id, true);
  const m = await ligne(id);
  assert.equal(m.statut, "envoye");
  assert.equal(m.envoye_par, ADMIN.email);
  await terminer(id, false); // trop tard
  await comme(ADMIN, "delete from emails_prospection where id = $1", [id]);
  await comme(ADMIN, "update emails_prospection set texte = 'autre' where id = $1", [id]);
  assert.deepEqual(await ligne(id), m);
  assert.equal(await reserver(id), "absent");
  await assert.rejects(ajouter("lea@studio.fr"), /unique/);
});

test("un envoi refusé redevient un brouillon, avec la raison", async () => {
  const id = await ajouter("refus@studio.fr");
  await reserver(id);
  await terminer(id, false, "OVH a refusé");
  const m = await ligne(id);
  assert.deepEqual([m.statut, m.envoye_le, m.erreur], ["brouillon", null, "OVH a refusé"]);
  assert.equal(await reserver(id), "ok");
});

test("rien ne part avec un champ à remplir ou vers une personne à ne plus contacter", async () => {
  assert.equal(await reserver(await ajouter("a@studio.fr", "Kylian\n[téléphone]")), "a_completer");
  await db.query("insert into opposition (email) values ('Non@studio.fr')");
  await db.query("insert into opposition (domaine) values ('ferme.fr')");
  assert.equal(await reserver(await ajouter("non@studio.fr")), "oppose");
  assert.equal(await reserver(await ajouter("x@ferme.fr")), "oppose");
});

test("adresses mal écrites refusées", async () => {
  for (const e of ["Lea@studio.fr", "a@b", "a@b.fr, c@d.fr", "a b@c.fr", "a@b.fr\nBcc: c@d.fr"]) await assert.rejects(ajouter(e), /check/, e);
});

test("un appelant et un visiteur n'ont accès à rien", async () => {
  const id = await ajouter("secret@studio.fr");
  assert.equal((await comme(ANNA, "select id from emails_prospection")).length, 0);
  await assert.rejects(ajouter("b@studio.fr", "x", ANNA), /row-level security/);
  await assert.rejects(reserver(id, ANNA), /responsables/);
  await assert.rejects(comme(ANNA, "select terminer_email($1, true)", [id]), /responsables/);
  await assert.rejects(commeVisiteur(db, "select reserver_email($1)", [id]), /permission denied/);
  await assert.rejects(commeVisiteur(db, "select id from emails_prospection"), /permission denied/);
  // Même un responsable ne marque pas un email comme parti sans passer par l'envoi.
  await assert.rejects(comme(ADMIN, "update emails_prospection set statut = 'envoye' where id = $1", [id]), /permission denied/);
  assert.equal((await ligne(id)).statut, "brouillon");
});

test("vingt emails par jour au plus", async () => {
  await db.query("delete from emails_prospection");
  for (let i = 0; i < 20; i++) assert.equal(await reserver(await ajouter(`p${i}@studio.fr`)), "ok");
  const id = await ajouter("p20@studio.fr");
  assert.equal(await reserver(id), "limite");
  await db.query("update emails_prospection set envoye_le = now() - interval '1 day' where email = 'p0@studio.fr'");
  assert.equal(await reserver(id), "ok");
});
