// Page Équipe : passer un appelant responsable ne lui fait rien perdre, et un appelant ne peut pas le faire lui-même.
import assert from "node:assert/strict";
import { before, test } from "node:test";
import { messageConnexion } from "../src/lib/message-connexion.ts";
import { commeMembre, creerBase } from "./base.mjs";

const uuid = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const CHEF = { id: uuid(1), email: "chef@test.fr" };
const ANNA = { id: uuid(3), email: "anna@test.fr" };
let db;
const sql = async (q, p) => (await db.query(q, p)).rows;
const comme = (qui, q, p) => commeMembre(db, qui, q, p);
const changer = (qui, valeurs) => comme(qui, `update equipe set ${valeurs} where email = $1 and role = 'appelant' returning email`, [ANNA.email]);

before(async () => {
  db = await creerBase();
  await sql("delete from equipe");
  for (const m of [CHEF, ANNA]) await sql("insert into auth.users (id, email) values ($1, $2)", [m.id, m.email]);
  await sql("insert into equipe (email, nom, role) values ($1,'Chef','admin'), ($2,'Anna','appelant')", [CHEF.email, ANNA.email]);
  await sql("update equipe set proprietaire = true where email = $1", [CHEF.email]);
});

test("un appelant ne change ni son rôle ni son nom", async () => {
  assert.equal((await changer(ANNA, "role = 'admin', nom = 'X'")).length, 0);
  assert.deepEqual(await sql("select nom, role from equipe where email = $1", [ANNA.email]), [{ nom: "Anna", role: "appelant" }]);
});

test("devenir responsable garde l'argent et les clients, et on peut encore demander son versement", async () => {
  await sql("insert into prospects (id, nom, statut) values ($1,'Client','client')", [uuid(10)]);
  const [plan] = await sql("select * from plans limit 1");
  await sql("insert into contrats (prospect_id, appelant_email, plan_id, plan_nom, commission_premier_mois, commission_mensuelle, signe_le) values ($1,$2,$3,'P',50,10,current_date - 40)", [uuid(10), ANNA.email, plan.id]);
  await sql("insert into facturation (email, nom_legal, siret, adresse, iban) values ($1,'Anna','12345678900011','1 rue','FR76')", [ANNA.email]);
  const solde = async () => Number((await sql("select solde_cagnotte($1) as s", [ANNA.email]))[0].s);
  const avant = await solde();
  assert.ok(avant >= 60);
  assert.equal((await changer(CHEF, "role = 'admin', fin_contrat = null")).length, 1);
  assert.equal((await comme(ANNA, "select est_admin() as a"))[0].a, false); // accès complet : seulement si on le lui ouvre
  assert.equal(await solde(), avant);
  await comme(ANNA, "select demander_versement(10)");
  assert.equal(await solde(), avant - 10);
});

test("un propriétaire coupe l'accès d'un responsable, le rend, et le repasse appelant ; un appelant ne le peut pas", async () => {
  const bruno = { id: uuid(4), email: "bruno@test.fr" };
  const zoe = { id: uuid(5), email: "zoe@test.fr" };
  for (const m of [bruno, zoe]) await sql("insert into auth.users (id, email) values ($1, $2)", [m.id, m.email]);
  await sql("insert into equipe (email, nom, role) values ($1,'Bruno','admin'), ($2,'Zoé','appelant')", [bruno.email, zoe.email]);
  const agir = (qui, valeurs) => comme(qui, `update equipe set ${valeurs} where email = $1 and role = 'admin' returning email`, [bruno.email]);
  const admin = async () => (await comme(bruno, "select est_admin() as a"))[0].a;
  assert.equal((await agir(zoe, "actif = false")).length, 0);
  assert.equal(await admin(), true);
  assert.equal((await agir(CHEF, "actif = false")).length, 1);
  assert.equal(await admin(), false);
  assert.equal((await agir(CHEF, "actif = true")).length, 1);
  assert.equal(await admin(), true);
  assert.equal((await agir(CHEF, "role = 'appelant'")).length, 1);
  assert.equal(await admin(), false);
  assert.equal((await comme(bruno, "select est_membre() as m"))[0].m, true);
});

test("un responsable qui n'est pas propriétaire ne touche à aucun responsable, même en direct dans la base", async () => {
  const intrus = { id: uuid(6), email: "intrus@test.fr" };
  const leo = { id: uuid(7), email: "leo@test.fr" };
  for (const m of [intrus, leo]) await sql("insert into auth.users (id, email) values ($1, $2)", [m.id, m.email]);
  await sql("insert into equipe (email, nom, role) values ($1,'Intrus','admin'), ($2,'Léo','appelant')", [intrus.email, leo.email]);
  const non = (qui, q, p) => assert.rejects(comme(qui, q, p), { code: "42501", message: /propriétaires|propre accès/ }, q);
  await sql("grant select on auth.users to authenticated"); // pour le lien au compte que fait la base d'essai
  for (const v of ["actif = false", "role = 'appelant'", "nom = 'X'", "email = 'x@test.fr'", "compte_id = null", "proprietaire = false", "acces_complet = true"])
    await non(intrus, `update equipe set ${v} where email = $1`, [CHEF.email]);
  await non(intrus, "update equipe set proprietaire = true where email = $1", [intrus.email]);
  await non(intrus, "update equipe set role = 'admin' where email = $1", [leo.email]);
  await non(intrus, "insert into equipe (email, nom, role) values ('ami@test.fr','Ami','admin')");
  await non(intrus, "insert into equipe (email, nom, role, proprietaire) values ('ami@test.fr','Ami','appelant',true)");
  // Il garde la gestion des appelants, et ses réglages à lui passent encore par les fonctions de la base.
  assert.equal((await comme(intrus, "update equipe set actif = false where email = $1 returning email", [leo.email])).length, 1);
  await comme(intrus, "insert into equipe (email, nom, role) values ('ami@test.fr','Ami','appelant')");
  await comme(intrus, "select fixer_objectif(5)");
  // Un propriétaire ne change pas son propre accès et n'en nomme pas d'autre depuis le site.
  await non(CHEF, "update equipe set actif = false where email = $1", [CHEF.email]);
  await non(CHEF, "update equipe set role = 'appelant' where email = $1", [CHEF.email]);
  await non(CHEF, "update equipe set proprietaire = true where email = $1", [intrus.email]);
  assert.equal((await comme(CHEF, "update equipe set role = 'admin' where email = 'ami@test.fr' returning email")).length, 1);
  assert.equal((await comme(CHEF, "update equipe set actif = false where email = $1 returning email", [intrus.email])).length, 1);
  assert.equal((await comme(intrus, "select est_admin() as a, est_proprietaire() as p"))[0].p, false);
});

test("un responsable sans accès complet n'a que les accès d'un appelant, jusqu'à ce qu'on les lui ouvre", async () => {
  const max = { id: uuid(8), email: "max@test.fr" };
  await sql("insert into auth.users (id, email) values ($1, $2)", [max.id, max.email]);
  await sql("insert into equipe (email, nom, role) values ($1,'Max','admin')", [max.email]);
  await sql("update equipe set acces_complet = false where email = $1", [max.email]);
  await sql("insert into versements (appelant_email, montant) values ($1, 5)", [ANNA.email]);
  const nb = async (t) => Number((await comme(max, `select count(*) n from ${t}`))[0].n);
  // L'argent, les IBAN, les clients, les entreprises et l'équipe des autres : rien à voir.
  for (const t of ["facturation", "versements", "contrats", "prospects", "demandes_versement", "candidatures", "emails_prospection", "journal", "connexions", "opposition"])
    assert.equal(await nb(t), 0, t);
  assert.equal(await nb("equipe"), 1);
  // Rien à changer ni à effacer.
  for (const t of ["plans", "paliers", "prospects", "contrats", "versements", "appels", "recherches", "opposition"])
    assert.equal((await comme(max, `delete from ${t} returning 1`)).length, 0, t);
  assert.equal((await comme(max, "update plans set nom = 'X' returning 1")).length, 0);
  assert.equal((await comme(max, "update equipe set actif = false where email = $1 returning 1", [ANNA.email])).length, 0);
  await assert.rejects(comme(max, "insert into versements (appelant_email, montant) values ($1, 5)", [max.email]), { code: "42501" });
  await assert.rejects(comme(max, "select reserver_email($1)", [uuid(99)]));
  await assert.rejects(comme(max, "select noter_virement($1)", [uuid(99)]));
  await assert.rejects(comme(max, "update equipe set acces_complet = true where email = $1", [max.email]).then((r) => assert.ok(r.length, "aucune ligne")));
  // On lui ouvre l'accès : il voit tout, sauf la gestion des responsables.
  await sql("update equipe set acces_complet = true where email = $1", [max.email]);
  assert.ok((await nb("facturation")) >= 1 && (await nb("equipe")) > 1 && (await nb("versements")) >= 1);
  await assert.rejects(comme(max, "update equipe set actif = false where email = $1", [CHEF.email]), { code: "42501" });
  // Un accès ouvert puis repassé appelant ne garde rien.
  await sql("update equipe set role = 'appelant' where email = $1", [max.email]);
  assert.equal((await comme(max, "select est_admin() as a"))[0].a, false);
});

test("le message de connexion mène à la bonne page, sans l'adresse dans le lien", () => {
  const m = messageConnexion("Anna Démo", ANNA.email, "https://site.test");
  assert.match(m, /^Bonjour Anna,/);
  assert.match(m, /https:\/\/site\.test\/login#premiere-fois\n/);
  assert.ok(m.includes(ANNA.email));
});
