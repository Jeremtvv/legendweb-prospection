// Qui entre dans l'équipe, ce qu'un visiteur peut savoir, et qui lit la liste « ne plus contacter ».
import assert from "node:assert/strict";
import { before, test } from "node:test";
import { commeMembre, commeVisiteur, creerBase } from "./base.mjs";

const uuid = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const LIEN = [{ method: "otp", timestamp: 1 }];
const MOT_DE_PASSE = [{ method: "password", timestamp: 1 }];
const empreinte = (c) => c.repeat(64);

let db;
const sql = async (q, p) => (await db.query(q, p)).rows;
const comme = (qui, q, p) => commeMembre(db, qui, q, p);
const membre = async (qui) => (await comme(qui, "select est_membre() as m, est_admin() as a"))[0];
const rattacher = async (qui) => (await comme(qui, "select rattacher_compte() as ok"))[0].ok;

let n = 0;
async function compte(email, { amr = MOT_DE_PASSE, mdp = "secret" } = {}) {
  const id = uuid(++n);
  await sql("insert into auth.users (id, email, encrypted_password) values ($1, $2, $3)", [id, email, mdp]);
  return session({ id, email }, amr);
}
async function session({ id, email }, amr) {
  const s = uuid(1000 + ++n);
  await sql("insert into auth.sessions (id, user_id) values ($1, $2)", [s, id]);
  return { id, email, session: s, amr };
}
const equipe = (email, role = "admin") => sql("insert into equipe (email, nom, role, acces_complet) values ($1, $1, $2, $2 = 'admin')", [email, role]);

before(async () => {
  db = await creerBase({ membresConnectes: false });
  await sql("delete from equipe");
});

test("un compte créé avec un simple mot de passe au nom d'un futur responsable n'a aucun accès", async () => {
  await equipe("futur@test.fr");
  const intrus = await compte("futur@test.fr");
  assert.equal(await rattacher(intrus), false);
  assert.deepEqual(await membre(intrus), { m: false, a: false });
  await sql("insert into prospects (nom) values ('Secret')");
  await sql("insert into facturation (email, iban) values ('futur@test.fr', 'FR76')").catch(() => {});
  const tables = await sql(
    "select c.oid::regclass::text as t from pg_class c where relnamespace = 'public'::regnamespace and relkind in ('r', 'v') and has_table_privilege('authenticated', c.oid, 'select')",
  );
  assert.ok(tables.length > 10);
  for (const { t } of tables) assert.equal((await comme(intrus, `select * from ${t}`)).length, 0, t);

  // Le vrai membre reçoit le lien dans sa boîte : il entre, et l'intrus perd son mot de passe et sa session.
  const vrai = await session(intrus, LIEN);
  assert.equal(await rattacher(vrai), true);
  assert.deepEqual(await membre(vrai), { m: true, a: true });
  assert.deepEqual(await membre(intrus), { m: false, a: false });
  assert.equal((await sql("select encrypted_password as m from auth.users where id = $1", [vrai.id]))[0].m, null);
  // Ensuite, il se connecte normalement avec son nouveau mot de passe.
  assert.equal((await membre(await session(vrai, MOT_DE_PASSE))).m, true);
});

test("le lien ne donne accès qu'aux personnes de l'équipe, et une fois coupé l'accès reste coupé", async () => {
  assert.equal(await rattacher(await compte("curieux@test.fr", { amr: LIEN })), false);
  await equipe("parti@test.fr", "appelant");
  const parti = await compte("parti@test.fr", { amr: LIEN });
  await sql("update equipe set actif = false where email = 'parti@test.fr'");
  assert.equal(await rattacher(parti), false);
});

test("changer l'adresse de son compte pour celle d'un responsable ne donne rien", async () => {
  await equipe("anna@test.fr", "appelant");
  await equipe("chef@test.fr");
  const anna = await compte("anna@test.fr", { amr: LIEN });
  assert.equal(await rattacher(anna), true);
  await sql("update auth.users set email = 'chef@test.fr' where id = $1", [anna.id]);
  // Sa session est fermée ; même avec une nouvelle, son compte reste celui d'Anna.
  assert.equal(await rattacher({ ...anna, email: "chef@test.fr" }), false);
  const nouvelle = await session({ id: anna.id, email: "chef@test.fr" }, LIEN);
  assert.equal(await rattacher(nouvelle), false);
  assert.equal((await membre(nouvelle)).m, false);

  // Un inconnu, avec sa propre boîte, qui prend ensuite l'adresse du responsable.
  const inconnu = await compte("inconnu@test.fr", { amr: LIEN });
  await sql("update auth.users set email = 'chef@test.fr' where id = $1", [inconnu.id]);
  assert.equal(await rattacher({ ...inconnu, email: "chef@test.fr" }), false);
});

test("mot-de-passe.bat relie le compte, et lui seul peut le faire", async () => {
  await equipe("bat@test.fr", "appelant");
  const c = await compte("bat@test.fr");
  await assert.rejects(comme(c, "select lier_compte($1, $2)", [c.email, c.id]), /permission denied/);
  await sql("select lier_compte($1, $2)", [c.email, c.id]);
  assert.equal((await membre(await session(c, MOT_DE_PASSE))).m, true);
});

test("seules les adresses de l'équipe peuvent créer un compte", async () => {
  await equipe("nouveau@test.fr", "appelant");
  const hook = async (email) => (await sql("select hook_creation_compte($1) as r", [{ user: { email } }]))[0].r;
  assert.deepEqual(await hook("Nouveau@test.fr"), {});
  for (const e of ["autre@test.fr", undefined]) assert.equal((await hook(e)).error.http_code, 403);
  await assert.rejects(commeVisiteur(db, "select hook_creation_compte('{}')"), /permission denied/);
});

test("un visiteur ne peut pas savoir qui est dans l'équipe", async () => {
  for (const e of ["chef@test.fr", "personne@test.fr"]) {
    assert.equal((await commeVisiteur(db, "select peut_se_connecter($1) as r", [e]))[0].r, true);
  }
  for (const f of ["est_membre()", "est_admin()", "mon_role()", "rattacher_compte()", "est_opposee('1','1','1')"]) {
    await assert.rejects(commeVisiteur(db, `select ${f}`), /permission denied/, f);
  }
  await assert.rejects(commeVisiteur(db, "select * from equipe"), /permission denied/);
});

test("les essais de connexion sont limités, par adresse email et en tout", async () => {
  const essai = async (ip, a) => (await commeVisiteur(db, "select noter_essai($1, $2) as ok", [empreinte(ip), empreinte(a)]))[0].ok;
  for (let i = 0; i < 10; i++) assert.equal(await essai("a", "1"), true);
  assert.equal(await essai("a", "1"), false);
  assert.equal(await essai("b", "1"), true); // une autre connexion internet n'est pas bloquée
  for (const c of "234") for (let i = 0; i < 10; i++) assert.equal(await essai("a", c), true);
  assert.equal(await essai("a", "5"), false);
  await sql("update essais_connexion set le = now() - interval '16 minutes'");
  assert.equal(await essai("a", "1"), true);
  await sql("update essais_connexion set le = now() - interval '16 minutes'");
  await commeVisiteur(db, "select reveil()");
  assert.equal((await sql("select 1 from essais_connexion")).length, 0);
  await assert.rejects(commeVisiteur(db, "select * from essais_connexion"), /permission denied/);
});

test("« ne plus contacter » : les raisons sont pour les responsables, le blocage vaut pour tous", async () => {
  await equipe("resp@test.fr");
  await equipe("carl@test.fr", "appelant");
  const resp = await compte("resp@test.fr", { amr: LIEN });
  const carl = await compte("carl@test.fr", { amr: LIEN });
  assert.ok((await rattacher(resp)) && (await rattacher(carl)));
  const p = uuid(9001);
  await sql("insert into prospects (id, nom, siren, telephone) values ($1, 'Refus', '111222333', '0100000001')", [p]);
  const [{ id: r }] = await comme(carl, "insert into recherches (metier, ville, code_insee) values ('Plombier', 'Bordeaux', '33063') returning id");
  await sql("insert into recherches_prospects (recherche_id, prospect_id) values ($1, $2)", [r, p]);
  const aAppeler = async () => (await comme(carl, "select id from liste_du_jour where id = $1", [p])).length;
  assert.equal(await aAppeler(), 1);

  await sql("insert into opposition (siren, raison) values ('111222333', 'note privée')");
  assert.equal(await aAppeler(), 0);
  const oppose = async (qui) => (await comme(qui, "select est_opposee('111222333', null, null) as o"))[0].o;
  assert.equal(await oppose(carl), true);
  assert.equal((await comme(carl, "select * from opposition")).length, 0);
  assert.equal((await comme(resp, "select raison from opposition where siren = '111222333'"))[0].raison, "note privée");
});
