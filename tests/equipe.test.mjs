// Page Équipe : les montants des plans et des bonus, et ce qu'un changement ne doit jamais toucher.
import assert from "node:assert/strict";
import { before, test } from "node:test";
import { lireEntier, lireMontant, verifierPalier, verifierPlan } from "../src/lib/montants.ts";
import { commeMembre, creerBase } from "./base.mjs";

test("un montant illisible ou vide n'est jamais lu comme 0", () => {
  const bons = { "50": 50, "50 €": 50, "49,90": 49.9, "49.9": 49.9, " 1 200,50€ ": 1200.5, "1\u202f200": 1200, "0": 0 };
  for (const [saisie, attendu] of Object.entries(bons)) assert.equal(lireMontant(saisie), attendu, saisie);
  for (const faux of ["", " ", "€", "abc", "50e", "-5", "1.200", "1,2,3", "1e3", "1234567", null, undefined]) {
    assert.equal(lireMontant(faux), null, String(faux));
  }
  assert.equal(lireEntier("10"), 10);
  for (const faux of ["", "0", "2,5", "-1", "dix"]) assert.equal(lireEntier(faux), null, faux);
});

test("un plan ou un bonus incomplet est refusé", () => {
  const plan = { nom: " Pro ", prix_mensuel: "199", commission_premier_mois: "120", commission_mensuelle: "0" };
  assert.deepEqual(verifierPlan(plan), {
    valeurs: { nom: "Pro", prix_mensuel: 199, commission_premier_mois: 120, commission_mensuelle: 0 },
  });
  for (const cle of Object.keys(plan)) assert.ok("erreur" in verifierPlan({ ...plan, [cle]: "" }), cle);
  assert.ok("erreur" in verifierPlan({ ...plan, prix_mensuel: "0" }));
  assert.deepEqual(verifierPalier({ clients: "10", bonus: "50" }), { valeurs: { clients: 10, bonus: 50 } });
  assert.ok("erreur" in verifierPalier({ clients: "10", bonus: "0" }));
  assert.ok("erreur" in verifierPalier({ clients: "", bonus: "50" }));
});

const uuid = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const ADMIN = { id: uuid(1), email: "admin@test.fr" };
const ANNA = { id: uuid(2), email: "anna@test.fr" };
let db;
const sql = async (q, p) => (await db.query(q, p)).rows;
const contrats = () => sql("select plan_nom, commission_premier_mois, commission_mensuelle from contrats order by id");
const bonus = () => sql("select clients, montant::float as montant from bonus where appelant_email = $1 order by clients", [ANNA.email]);

before(async () => {
  db = await creerBase();
  await sql("delete from equipe");
  await sql("delete from paliers");
  for (const m of [ADMIN, ANNA]) await sql("insert into auth.users (id, email) values ($1, $2)", [m.id, m.email]);
  await sql("insert into equipe (email, nom, role) values ($1,'Admin','admin'), ($2,'Anna','appelant')", [ADMIN.email, ANNA.email]);
  await sql("insert into paliers (clients, bonus) values (2, 25), (5, 100)");
  const [plan] = await sql("select * from plans where nom = 'Pro'");
  // Deux clients validés, et un troisième encore dans ses 14 jours.
  for (const [i, age] of [20, 30, 3].entries()) {
    await sql("insert into prospects (id, nom) values ($1, $2)", [uuid(10 + i), `E${i}`]);
    await sql(
      "insert into contrats (prospect_id, appelant_email, plan_id, plan_nom, commission_premier_mois, commission_mensuelle, signe_le) values ($1,'Anna@test.fr',$2,'Pro',120,25,current_date - $3::int)",
      [uuid(10 + i), plan.id, age],
    );
  }
});

test("modifier puis supprimer un plan ne change rien aux clients déjà signés", async () => {
  const avant = await contrats();
  await commeMembre(db, ADMIN, "update plans set commission_premier_mois = 1, commission_mensuelle = 1, nom = 'X' where nom = 'Pro'");
  assert.deepEqual(await contrats(), avant);
  assert.equal((await commeMembre(db, ADMIN, "delete from plans where nom = 'X' returning id")).length, 1);
  assert.deepEqual(await contrats(), avant);
  assert.equal((await sql("select 1 from contrats where plan_id is null")).length, 3);
});

// La page Équipe appelle crediter_bonus pour chaque appelant avant de toucher à un palier.
test("un bonus crédité garde son montant quand le palier change ou disparaît", async () => {
  assert.deepEqual(await bonus(), []);
  await commeMembre(db, ADMIN, "select crediter_bonus($1)", [ANNA.email]);
  await commeMembre(db, ADMIN, "update paliers set bonus = 5 where clients = 2");
  assert.deepEqual(await bonus(), [{ clients: 2, montant: 25 }]); // l'ancien montant, pas le nouveau
  assert.equal((await commeMembre(db, ADMIN, "delete from paliers where clients = 2 returning id")).length, 1);
  assert.deepEqual(await bonus(), [{ clients: 2, montant: 25 }]);
});

test("un appelant ne change ni les plans ni les bonus", async () => {
  for (const q of ["update plans set prix_mensuel = 1 returning id", "delete from plans returning id", "delete from paliers returning id"]) {
    assert.equal((await commeMembre(db, ANNA, q)).length, 0, q);
  }
  await assert.rejects(commeMembre(db, ANNA, "insert into paliers (clients, bonus) values (1, 999)"));
  assert.deepEqual(await bonus(), [{ clients: 2, montant: 25 }]);
});
