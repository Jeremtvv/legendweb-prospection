// Le CV d'une candidature : un visiteur dépose le sien, seuls les admins le lisent.
import assert from "node:assert/strict";
import { before, test } from "node:test";
import { commeMembre, commeVisiteur, creerBase } from "./base.mjs";

const ADMIN = { id: "00000000-0000-4000-8000-000000000001", email: "admin@test.fr" };
const ANNA = { id: "00000000-0000-4000-8000-000000000002", email: "anna@test.fr" };
const CHAMPS = "'Léa','Test',$1,'0600000000','Bordeaux','etudiant','5_10','','Envie de vendre',''";

let db;
const postuler = async (email) => (await commeVisiteur(db, `select postuler_avec_cv(${CHAMPS}) as r`, [email]))[0].r;
const deposer = (chemin, espace = "cv") =>
  commeVisiteur(db, "insert into storage.objects (bucket_id, name) values ($1, $2)", [espace, chemin]);
const nombre = async (chemin) => (await db.query("select 1 from candidatures where cv_chemin = $1", [chemin])).rows.length;

before(async () => {
  db = await creerBase();
  for (const m of [ADMIN, ANNA]) await db.query("insert into auth.users (id, email) values ($1, $2)", [m.id, m.email]);
  await db.query("delete from equipe");
  await db.query("insert into equipe (email, nom, role) values ($1,'Admin','admin'), ($2,'Anna','appelant')", [ADMIN.email, ANNA.email]);
});

test("un visiteur dépose le CV de sa candidature, une seule fois, et nulle part ailleurs", async () => {
  const { reponse, chemin } = await postuler("lea@test.fr");
  assert.equal(reponse, "ok");
  await assert.rejects(deposer("autre.pdf"), /row-level security/);
  await assert.rejects(deposer(chemin, "autre"), /row-level security/);
  await deposer(chemin);
  await assert.rejects(deposer(chemin), /unique/);
  assert.deepEqual(await postuler("lea@test.fr"), { reponse: "deja" });
});

test("passé 10 minutes, le dépôt est fermé", async () => {
  const { chemin } = await postuler("tard@test.fr");
  await db.query("update candidatures set cree_le = now() - interval '11 minutes' where cv_chemin = $1", [chemin]);
  await assert.rejects(deposer(chemin), /row-level security/);
});

test("seuls les admins voient et suppriment les CV", async () => {
  const lire = "select name from storage.objects";
  assert.equal((await commeVisiteur(db, lire)).length, 0);
  assert.equal((await commeMembre(db, ANNA, lire)).length, 0);
  assert.equal((await commeMembre(db, ANNA, "delete from storage.objects returning name")).length, 0);
  assert.equal((await commeMembre(db, ADMIN, lire)).length, 1);
});

test("une candidature n'est annulée que si son CV n'est pas arrivé", async () => {
  const annuler = (chemin) => commeVisiteur(db, "select annuler_candidature_sans_cv($1)", [chemin]);
  const sans = (await postuler("sans@test.fr")).chemin;
  await annuler(sans);
  assert.equal(await nombre(sans), 0);
  const avec = (await postuler("avec@test.fr")).chemin;
  await deposer(avec);
  await annuler(avec);
  assert.equal(await nombre(avec), 1);
});

test("on ne postule plus sans passer par le formulaire avec CV", async () => {
  await assert.rejects(commeVisiteur(db, `select postuler(${CHAMPS})`, ["direct@test.fr"]), /permission denied/);
});
