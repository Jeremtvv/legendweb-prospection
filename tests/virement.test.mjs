// « Virement fait » : une demande ne donne jamais deux versements.
import assert from "node:assert/strict";
import { before, test } from "node:test";
import { commeMembre, commeVisiteur, creerBase } from "./base.mjs";

const uuid = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const ADMIN = { id: uuid(1), email: "admin@test.fr" };
const AUTRE = { id: uuid(2), email: "autre@test.fr" };
const ANNA = { id: uuid(3), email: "anna@test.fr" };
let db;
const sql = async (q, p) => (await db.query(q, p)).rows;
const noter = async (qui, id) => (await commeMembre(db, qui, "select noter_virement($1) as r", [id]))[0].r;
const versements = () => sql("select appelant_email, montant::float as montant, note from versements");
const solde = async () => Number((await sql("select solde_cagnotte($1) as s", [ANNA.email]))[0].s);

async function demande(numero, statut = "en_attente") {
  const [{ id }] = await sql(
    "insert into demandes_versement (appelant_email, montant, numero, facture, statut) values ($1, 50, $2, '{}', $3) returning id",
    [ANNA.email, numero, statut],
  );
  return id;
}

before(async () => {
  db = await creerBase();
  await sql("delete from equipe");
  for (const m of [ADMIN, AUTRE, ANNA]) await sql("insert into auth.users (id, email) values ($1, $2)", [m.id, m.email]);
  await sql("insert into equipe (email, nom, role) values ($1,'Admin','admin'), ($2,'Autre','admin'), ($3,'Anna','appelant')", [
    ADMIN.email, AUTRE.email, ANNA.email,
  ]);
  await sql("insert into prospects (id, nom) values ($1, 'E')", [uuid(10)]);
  await sql(
    "insert into contrats (prospect_id, appelant_email, plan_nom, commission_premier_mois, commission_mensuelle, signe_le) values ($1,$2,'Pro',120,0,current_date - 20)",
    [uuid(10), ANNA.email],
  );
});

test("un appelant ou un visiteur ne note pas de virement", async () => {
  const id = await demande("F-0");
  await assert.rejects(noter(ANNA, id), /responsables/);
  await assert.rejects(commeVisiteur(db, "select noter_virement($1)", [id]));
  assert.deepEqual(await versements(), []);
  await sql("delete from demandes_versement");
});

test("deux confirmations de la même demande : un seul versement, une seule baisse", async () => {
  const id = await demande("F-1");
  assert.equal(await solde(), 70);
  assert.equal(await noter(ADMIN, id), ANNA.email);
  assert.equal(await noter(AUTRE, id), null);
  assert.deepEqual(await versements(), [{ appelant_email: ANNA.email, montant: 50, note: "Facture F-1" }]);
  assert.equal(await solde(), 70);
  const [d] = await sql("select statut, versement_id, traitee_le from demandes_versement where id = $1", [id]);
  assert.equal(d.statut, "payee");
  assert.ok(d.versement_id && d.traitee_le);
});

test("une demande annulée ou inconnue ne donne aucun versement", async () => {
  assert.equal(await noter(ADMIN, await demande("F-2", "annulee")), null);
  assert.equal(await noter(ADMIN, uuid(999)), null);
  assert.equal((await versements()).length, 1);
});
