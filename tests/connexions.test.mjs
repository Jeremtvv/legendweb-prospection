// Équipe → Connexions : qui est là, combien de temps, et le journal des actions importantes.
import assert from "node:assert/strict";
import { before, test } from "node:test";
import { dureeParlee, enLigne, minutes, totalMinutes } from "../src/lib/connexions.ts";
import { commeMembre, commeVisiteur, creerBase } from "./base.mjs";

const uuid = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const ADMIN = { id: uuid(1), email: "admin@test.fr" };
const ANNA = { id: uuid(2), email: "anna@test.fr" };
const DEHORS = { id: uuid(3), email: "dehors@test.fr" };
let db;
const sql = async (q, p) => (await db.query(q, p)).rows;
const presence = (qui) => commeMembre(db, qui, "select signaler_presence()");
const journal = async () => {
  const l = await sql("select email, action, cible, montant::float as montant from journal order by id");
  await sql("delete from journal");
  return l.map((x) => [x.email.split("@")[0], x.action, x.cible, x.montant]);
};

before(async () => {
  db = await creerBase();
  await sql("delete from equipe");
  await sql("insert into auth.users (id, email) values ($1,$2), ($3,$4)", [ADMIN.id, ADMIN.email, ANNA.id, ANNA.email]);
  await sql("insert into equipe (email, nom, role) values ($1,'Admin','admin'), ($2,'Anna','appelant')", [ADMIN.email, ANNA.email]);
  await sql("insert into prospects (id, nom, reserve_a, reserve_jusqu_au) values ($1,'Garage', $2, now() + interval '9 days')", [uuid(10), ANNA.email]);
});

test("les durées", () => {
  const c = { debut: "2026-12-27T22:00:00Z", vu_le: "2026-12-28T00:30:00Z" };
  assert.equal(minutes(c), 150);
  assert.equal(totalMinutes([c], "2026-12-27T23:00:00Z"), 90); // seulement après minuit à Paris
  assert.equal(totalMinutes([c], "2026-12-28T23:00:00Z"), 0);
  assert.deepEqual([0, 34, 60, 66, 314].map(dureeParlee), ["0 min", "34 min", "1 h", "1 h 06", "5 h 14"]);
  assert.equal(enLigne(c, Date.parse("2026-12-28T00:32:00Z")), true);
  assert.equal(enLigne(c, Date.parse("2026-12-28T00:34:00Z")), false);
  assert.equal(enLigne(undefined), false);
});

test("une connexion se prolonge, puis une autre s'ouvre après dix minutes sans signe", async () => {
  await presence(ANNA);
  await sql("update connexions set debut = now() - interval '20 minutes', vu_le = now() - interval '8 minutes'");
  await presence(ANNA);
  assert.equal((await sql("select 1 from connexions where vu_le = debut + interval '20 minutes' or vu_le > now() - interval '1 minute'")).length, 1);
  await sql("update connexions set debut = now() - interval '40 minutes', vu_le = now() - interval '11 minutes'");
  await presence(ANNA);
  assert.equal((await sql("select 1 from connexions where email = $1", [ANNA.email])).length, 2);
});

test("les lignes de plus de six mois s'effacent", async () => {
  await sql("insert into connexions (email, debut, vu_le) values ('vieux@test.fr', now() - interval '7 months', now() - interval '7 months')");
  await sql("insert into journal (email, action, cree_le) values ('vieux@test.fr', 'x', now() - interval '7 months')");
  await presence(ADMIN);
  assert.equal((await sql("select 1 from connexions where email = 'vieux@test.fr' union all select 1 from journal")).length, 0);
});

test("seuls les responsables lisent, et personne n'écrit à la main", async () => {
  await sql("insert into journal (email, action) values ($1, 'x')", [ANNA.email]);
  for (const t of ["connexions", "journal"]) {
    assert.ok((await commeMembre(db, ADMIN, `select * from ${t}`)).length > 0);
    assert.equal((await commeMembre(db, ANNA, `select * from ${t}`)).length, 0);
    await assert.rejects(commeVisiteur(db, `select * from ${t}`));
    await assert.rejects(commeMembre(db, ADMIN, `delete from ${t}`));
  }
  await assert.rejects(commeMembre(db, ANNA, "insert into journal (email, action) values ('admin@test.fr', 'x')"));
  await assert.rejects(commeMembre(db, ANNA, "select noter_action('contrat_signe', 'faux')"));
  await assert.rejects(commeVisiteur(db, "select signaler_presence()"));
  await presence(DEHORS);
  await commeMembre(db, DEHORS, "select noter_export()");
  assert.equal((await sql("select 1 from connexions where email = $1", [DEHORS.email])).length, 0);
  assert.equal((await journal()).length, 1);
});

test("les actions importantes sont notées au nom de celui qui les fait", async () => {
  await commeMembre(db, ANNA, "insert into recherches (metier, ville, code_insee, auteur_id, auteur_email) values ('Plombier','Clamart','92023',$1,$2)", [ANNA.id, ANNA.email]);
  await commeMembre(db, ADMIN, "insert into recherches (metier, ville, code_insee, auteur_id, auteur_email) values ('Plombier','Meudon','92048',$1,$2), ('Garage','Meudon','92048',$1,$2)", [ADMIN.id, ADMIN.email]);
  await commeMembre(db, ANNA, "insert into facturation (email, iban) values ($1, 'FR1')", [ANNA.email]);
  await commeMembre(db, ANNA, "update facturation set iban = 'FR1', adresse = 'ici'");
  await commeMembre(db, ANNA, "update facturation set iban = 'FR2'");
  await commeMembre(db, ANNA, "select noter_export()");
  assert.deepEqual(await journal(), [
    ["anna", "recherche_lancee", "Plombier à Clamart", null],
    ["admin", "recherche_lancee", "2 métiers à Meudon", null],
    ["anna", "iban_modifie", null, null],
    ["anna", "iban_modifie", null, null],
    ["anna", "export_clients", null, null],
  ]);

  await commeMembre(db, ADMIN, "insert into contrats (prospect_id, appelant_email, plan_nom, commission_premier_mois, commission_mensuelle) values ($1,$2,'Pro',120,25)", [uuid(10), ANNA.email]);
  await commeMembre(db, ADMIN, "update contrats set resilie_le = current_date");
  await commeMembre(db, ADMIN, "insert into versements (appelant_email, montant) values ('Anna@test.fr', 50)");
  await commeMembre(db, ADMIN, "update equipe set actif = false, fin_contrat = current_date where email = $1", [ANNA.email]);
  await commeMembre(db, ADMIN, "update equipe set actif = true where email = $1", [ANNA.email]);
  await commeMembre(db, ADMIN, "update equipe set zone = '92' where email = $1", [ANNA.email]);
  await commeMembre(db, ADMIN, "update plans set ordre = 9 where nom = 'Pro'");
  await commeMembre(db, ADMIN, "update plans set prix_mensuel = 210 where nom = 'Pro'");
  assert.deepEqual(await journal(), [
    ["admin", "contrat_signe", "Garage", null],
    ["admin", "contrat_resilie", "Garage", null],
    ["admin", "virement_confirme", "Anna", 50],
    ["admin", "acces_coupe", "Anna", null],
    ["admin", "acces_rendu", "Anna", null],
    ["admin", "tarif_modifie", "Pro", null],
  ]);
});

test("le programme de fond n'est pas suivi, et un journal en panne ne bloque rien", async () => {
  await sql("insert into recherches (metier, ville) values ('Fleuriste','Sèvres')");
  assert.deepEqual(await journal(), []);
  await sql("alter table journal rename to journal_absent");
  await commeMembre(db, ADMIN, "insert into versements (appelant_email, montant) values ($1, 10)", [ANNA.email]);
  await sql("alter table journal_absent rename to journal");
  assert.equal((await sql("select 1 from versements where montant = 10")).length, 1);
});
