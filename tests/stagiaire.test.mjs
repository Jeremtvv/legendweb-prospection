// Le rôle stagiaire : il prospecte comme un appelant, ne lit et ne gagne rien, et reçoit des missions.
import assert from "node:assert/strict";
import { before, test } from "node:test";
import { commeMembre, creerBase } from "./base.mjs";

const uuid = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const CHEF = { id: uuid(1), email: "chef@test.fr" };
const SAM = { id: uuid(2), email: "sam@test.fr" }; // stagiaire
const ANNA = { id: uuid(3), email: "anna@test.fr" }; // appelante
let db;
let plan;
const sql = async (q, p) => (await db.query(q, p)).rows;
const comme = (qui, q, p) => commeMembre(db, qui, q, p);
const refuse = (promesse, motif) => assert.rejects(promesse, motif ?? /./);
const compte = async (qui, table) => (await comme(qui, `select * from ${table}`)).length;

let n = 100;
async function trouvee(qui) {
  const id = uuid(++n);
  await sql("insert into prospects (id, nom, siren, telephone) values ($1, $2, $3, $4)", [id, `E${n}`, String(100000000 + n), `01000${String(n).padStart(5, "0")}`]);
  const [r] = await comme(qui, "insert into recherches (metier, ville, code_insee) values ('Plombier', 'Bordeaux', '33063') returning id");
  await sql("insert into recherches_prospects (recherche_id, prospect_id) values ($1, $2)", [r.id, id]);
  return id;
}
const signer = (prospect, email, age = 20) =>
  comme(
    CHEF,
    "insert into contrats (prospect_id, appelant_email, plan_id, plan_nom, commission_premier_mois, commission_mensuelle, signe_le) values ($1,$2,$3,'Pro',120,25,current_date - $4::int) returning *",
    [prospect, email, plan.id, age],
  );

before(async () => {
  db = await creerBase();
  await sql("delete from equipe");
  await sql("delete from paliers");
  for (const m of [CHEF, SAM, ANNA]) await sql("insert into auth.users (id, email) values ($1, $2)", [m.id, m.email]);
  await sql("insert into equipe (email, nom, role, proprietaire) values ($1,'Chef','admin',true), ($2,'Sam','stagiaire',false), ($3,'Anna','appelant',false)", [CHEF.email, SAM.email, ANNA.email]);
  await sql("insert into paliers (clients, bonus) values (1, 25)");
  [plan] = await sql("select * from plans limit 1");
});

test("il cherche, appelle et transmet comme un appelant, sans pouvoir conclure", async () => {
  const p = await trouvee(SAM);
  assert.equal((await sql("select reserve_a from prospects where id = $1", [p]))[0].reserve_a, SAM.email);
  assert.equal((await comme(ANNA, "select id from prospects where id = $1", [p])).length, 0);
  assert.equal((await comme(SAM, "select id from liste_du_jour where id = $1", [p])).length, 1);
  await comme(SAM, "select noter_appel($1, 'interesse', 'note')", [p]);
  for (const r of ["conclu", "client", "perdu"]) await refuse(comme(SAM, "select noter_appel($1, $2)", [p, r]), /responsables/);
  await comme(SAM, "select transmettre($1,'chaud','abc','abc','abc')", [p]);
  await comme(SAM, "update relais set etape = 'signe' where prospect_id = $1", [p]);
  assert.equal((await sql("select etape from relais where prospect_id = $1", [p]))[0].etape, "a_conclure");
  await refuse(comme(SAM, "insert into contrats (prospect_id, appelant_email, plan_nom, commission_premier_mois, commission_mensuelle) values ($1,$2,'x',9,9)", [p, SAM.email]));
});

test("un client qu'il a trouvé ne lui rapporte rien, même s'il devient appelant ensuite", async () => {
  const p = await trouvee(SAM);
  const [c] = await signer(p, SAM.email);
  assert.deepEqual([Number(c.commission_premier_mois), Number(c.commission_mensuelle), c.par_stagiaire], [0, 0, true]);
  await comme(CHEF, "update contrats set commission_premier_mois = 500, par_stagiaire = false where id = $1", [c.id]);
  await comme(CHEF, "select crediter_bonus($1)", [SAM.email]);
  await comme(SAM, "select crediter_bonus($1)", [SAM.email]);
  await comme(CHEF, "update equipe set role = 'appelant' where email = $1", [SAM.email]);
  await comme(SAM, "select crediter_bonus($1)", [SAM.email]);
  assert.equal(Number((await sql("select solde_cagnotte($1) as s", [SAM.email]))[0].s), 0);
  assert.equal((await sql("select 1 from bonus")).length, 0);
  await comme(CHEF, "update equipe set role = 'stagiaire' where email = $1", [SAM.email]);
});

test("il ne lit rien sur l'argent, même en direct dans la base ; un appelant le lit toujours", async () => {
  await signer(await trouvee(ANNA), ANNA.email);
  await comme(ANNA, "select crediter_bonus($1)", [ANNA.email]);
  // Des lignes à son nom, pour être sûr que c'est bien le rôle qui les cache.
  await sql("insert into versements (appelant_email, montant) values ($1, 10), ($2, 10)", [SAM.email, ANNA.email]);
  await sql("insert into bonus (appelant_email, clients, montant) values ($1, 9, 9)", [SAM.email]);
  await sql("insert into facturation (email, siret) values ($1, '1'), ($2, '1')", [SAM.email, ANNA.email]);
  for (const t of ["plans", "paliers", "contrats", "versements", "bonus", "facturation", "demandes_versement"]) {
    assert.equal(await compte(SAM, t), 0, t);
    if (t !== "demandes_versement") assert.ok((await compte(ANNA, t)) > 0, t);
  }
  await refuse(comme(SAM, "insert into facturation (email, siret) values ($1, '2') on conflict (email) do update set siret = '2'", [SAM.email]));
  await sql("update facturation set nom_legal = 'S', siret = '12345678901234', adresse = 'R', iban = 'FR76' where email = $1", [SAM.email]);
  await sql("insert into bonus (appelant_email, clients, montant) values ($1, 8, 500)", [SAM.email]);
  await refuse(comme(SAM, "select demander_versement(5)"), /pas de cagnotte/);
  await sql("delete from bonus where appelant_email = $1", [SAM.email]);
});

test("un appelant qui a une cagnotte ne devient pas stagiaire", async () => {
  await refuse(comme(CHEF, "update equipe set role = 'stagiaire' where email = $1", [ANNA.email]), /déjà une cagnotte/);
  await refuse(sql("update equipe set role = 'autre' where email = $1", [ANNA.email]), /equipe_role_check/);
  await comme(SAM, "update equipe set role = 'appelant' where email = $1", [SAM.email]);
  assert.equal((await sql("select role from equipe where email = $1", [SAM.email]))[0].role, "stagiaire");
});

test("missions : données par un responsable à un stagiaire, qui les coche sans rien changer d'autre", async () => {
  const donner = (qui, email) => comme(qui, "insert into missions (pour_email, titre) values ($1, 'Monter la vidéo') returning *", [email]);
  const [m] = await donner(CHEF, SAM.email);
  assert.equal(m.cree_par, CHEF.email);
  await refuse(donner(CHEF, ANNA.email)); // un appelant est indépendant
  await refuse(donner(SAM, SAM.email));
  assert.equal(await compte(SAM, "missions"), 1);
  assert.equal(await compte(ANNA, "missions"), 0);
  await comme(SAM, "update missions set titre = 'X' where id = $1", [m.id]);
  await comme(SAM, "delete from missions where id = $1", [m.id]);
  await refuse(comme(ANNA, "select rendre_mission($1, true, 'x')", [m.id]), /introuvable/);
  await comme(SAM, "select rendre_mission($1, true, ' https://exemple.fr ')", [m.id]);
  let [apres] = await sql("select * from missions where id = $1", [m.id]);
  assert.deepEqual([apres.titre, apres.retour, !!apres.faite_le], ["Monter la vidéo", "https://exemple.fr", true]);
  await comme(SAM, "select rendre_mission($1, false)", [m.id]);
  [apres] = await sql("select * from missions where id = $1", [m.id]);
  assert.equal(apres.faite_le, null);
});

test("stage terminé : plus d'appels, plus de recherches, plus de missions à cocher", async () => {
  const p = await trouvee(SAM);
  const [m] = await sql("select id from missions");
  await sql("update equipe set fin_contrat = current_date - 2 where email = $1", [SAM.email]);
  await refuse(comme(SAM, "select noter_appel($1, 'refus')", [p]), /ne fait pas partie des tiens/);
  await refuse(trouvee(SAM), /terminé/);
  await refuse(comme(SAM, "select rendre_mission($1, true)", [m.id]), /refusé/);
});
