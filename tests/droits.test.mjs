// Ce qu'un appelant peut faire, et surtout ce que la base lui refuse même sans passer par le site.
import assert from "node:assert/strict";
import { before, test } from "node:test";
import { commeMembre, creerBase } from "./base.mjs";

const uuid = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const ADMIN = { id: uuid(1), email: "admin@test.fr" };
const ANNA = { id: uuid(2), email: "anna@test.fr" };
const BILAL = { id: uuid(3), email: "bilal@test.fr" };
const INCONNU = { id: uuid(4), email: "inconnu@test.fr" };

let db;
const sql = async (q, p) => (await db.query(q, p)).rows;
const comme = (qui, q, p) => commeMembre(db, qui, q, p);
const refuse = (promesse, motif) => assert.rejects(promesse, motif ?? /./);
const noter = (qui, id, resultat, quand = null) => comme(qui, "select noter_appel($1, $2, 'note', $3)", [id, resultat, quand]);
const fiche = async (id) => (await sql("select * from prospects where id = $1", [id]))[0];
const dans = (jours) => new Date(Date.now() + jours * 86_400_000).toISOString();

let n = 100;
async function entreprise() {
  const id = uuid(++n);
  await sql("insert into prospects (id, nom, siren, telephone) values ($1, $2, $3, $4)", [
    id, `Entreprise ${n}`, String(100000000 + n), `01000${String(n).padStart(5, "0")}`,
  ]);
  return id;
}
// Une recherche lancée par quelqu'un, qui trouve ces entreprises (comme le fait le programme).
async function recherche(qui, ids) {
  const [{ id }] = await comme(
    qui,
    "insert into recherches (metier, ville, code_insee) values ('Plombier', 'Bordeaux', '33063') returning id",
  );
  for (const p of ids) await sql("insert into recherches_prospects (recherche_id, prospect_id) values ($1, $2)", [id, p]);
  return id;
}

before(async () => {
  db = await creerBase();
  for (const m of [ADMIN, ANNA, BILAL, INCONNU]) await sql("insert into auth.users (id, email) values ($1, $2)", [m.id, m.email]);
  await sql("delete from equipe");
  await sql(
    "insert into equipe (email, nom, role, zone) values ($1,'Admin','admin',null), ($2,'Anna','appelant','Gironde, Saint-Étienne'), ($3,'Bilal','appelant',null)",
    [ADMIN.email, ANNA.email, BILAL.email],
  );
});

test("une entreprise trouvée est réservée 15 jours à un seul appelant", async () => {
  const p = await entreprise();
  await recherche(ANNA, [p]);
  await recherche(BILAL, [p]);
  const f = await fiche(p);
  assert.equal(f.reserve_a, ANNA.email);
  assert.ok(Math.abs(new Date(f.reserve_jusqu_au) - Date.now() - 15 * 86_400_000) < 60_000);
  assert.equal((await comme(ANNA, "select id from prospects where id = $1", [p])).length, 1);
  assert.equal((await comme(BILAL, "select id from prospects where id = $1", [p])).length, 0);
  assert.equal((await comme(ANNA, "select id from liste_du_jour where id = $1", [p])).length, 1);
  assert.equal((await comme(ADMIN, "select id from liste_du_jour where id = $1", [p])).length, 0);
  await refuse(noter(BILAL, p, "refus"), /déjà suivie/);
  await refuse(comme(BILAL, "select transmettre($1,'chaud','abc','abc','abc')", [p]));

  // Rien fait pendant 15 jours : l'entreprise est libre, le premier qui appelle la garde.
  await sql("update prospects set reserve_jusqu_au = now() - interval '1 minute' where id = $1", [p]);
  await noter(BILAL, p, "pas_de_reponse");
  assert.equal((await fiche(p)).reserve_a, BILAL.email);
  await refuse(noter(ANNA, p, "refus"), /déjà suivie/);
});

test("relancer la même recherche ne prolonge pas la réservation", async () => {
  const p = await entreprise();
  await recherche(ANNA, [p]);
  await sql("update prospects set reserve_jusqu_au = now() - interval '1 day' where id = $1", [p]);
  await recherche(ANNA, [p]);
  assert.ok(new Date((await fiche(p)).reserve_jusqu_au) < new Date());
});

test("un appelant désactivé libère ses entreprises, une recherche d'admin ne réserve rien", async () => {
  const [a, b] = [await entreprise(), await entreprise()];
  await recherche(ADMIN, [a]);
  assert.equal((await fiche(a)).reserve_a, null);
  await recherche(BILAL, [b]);
  await recherche(ANNA, [b]);
  await sql("update equipe set actif = false where email = $1", [BILAL.email]);
  assert.equal((await comme(ANNA, "select id from prospects where id = $1", [b])).length, 1);
  await sql("update equipe set actif = true where email = $1", [BILAL.email]);
});

test("liste partagée : prise par un seul, et libre à nouveau après 15 jours sans rien", async () => {
  const p = await entreprise();
  await comme(ADMIN, "update prospects set partage_le = now() where id = $1", [p]);
  assert.equal((await comme(ANNA, "select prendre($1) as ok", [p]))[0].ok, true);
  assert.equal((await comme(BILAL, "select prendre($1) as ok", [p]))[0].ok, false);
  assert.equal((await comme(ANNA, "select id from liste_du_jour where id = $1", [p])).length, 1);
  await sql("update prospects set reserve_jusqu_au = now() - interval '1 minute' where id = $1", [p]);
  assert.equal((await comme(ANNA, "select id from liste_du_jour where id = $1", [p])).length, 0);
  assert.equal((await comme(BILAL, "select prendre($1) as ok", [p]))[0].ok, true);
  assert.equal((await fiche(p)).attribue_a, BILAL.email);
});

test("un appelant ne modifie rien directement", async () => {
  const p = await entreprise();
  await recherche(ANNA, [p]);
  await comme(ANNA, "update prospects set statut = 'client', reserve_jusqu_au = now() + interval '9 years' where id = $1", [p]);
  assert.equal((await fiche(p)).statut, "a_appeler");
  for (const r of ["client", "conclu", "a_conclure", "perdu"]) await refuse(noter(ANNA, p, r), /responsables/);
  await refuse(comme(ANNA, "insert into appels (prospect_id, resultat, auteur_id, auteur_email) values ($1,'refus',$2,$3)", [p, ANNA.id, ANNA.email]));
  await refuse(comme(ANNA, "insert into contrats (prospect_id, appelant_email, plan_nom, commission_premier_mois, commission_mensuelle) values ($1,$2,'x',999,999)", [p, ANNA.email]));
  await comme(ANNA, "update equipe set role = 'admin', zone = null where email = $1", [ANNA.email]);
  assert.equal((await sql("select role from equipe where email = $1", [ANNA.email]))[0].role, "appelant");
  await refuse(comme(ANNA, "truncate prospects cascade"));
});

test("« Ne plus contacter » : définitif pour un appelant, modifiable par un admin", async () => {
  const p = await entreprise();
  await recherche(ANNA, [p]);
  await noter(ANNA, p, "ne_plus_contacter");
  const { siren } = await fiche(p);
  await comme(ANNA, "delete from opposition where siren = $1", [siren]);
  await comme(ANNA, "update opposition set siren = '999999999' where siren = $1", [siren]);
  assert.equal((await sql("select 1 from opposition where siren = $1", [siren])).length, 1);
  await refuse(comme(ANNA, "insert into opposition (siren) values ('123456789')"));
  await refuse(noter(ANNA, p, "interesse"), /définitif/);
  await refuse(comme(ANNA, "select annuler_appel($1)", [p]));
  await comme(ADMIN, "delete from opposition where siren = $1", [siren]);
  assert.equal((await sql("select 1 from opposition where siren = $1", [siren])).length, 0);
});

test("un prospect chaud garde toujours une date et revient le jour venu", async () => {
  const p = await entreprise();
  await recherche(ANNA, [p]);
  await noter(ANNA, p, "interesse");
  assert.ok(new Date((await fiche(p)).prochain_appel) > new Date());
  for (const r of ["interesse", "audit_envoye", "rendez_vous", "a_rappeler", "pas_de_reponse"]) {
    const quand = dans(20);
    await noter(ANNA, p, r, quand);
    const f = await fiche(p);
    assert.equal(new Date(f.prochain_appel).toISOString(), quand, r);
    assert.ok(new Date(f.reserve_jusqu_au) > new Date(dans(26)), r);
  }
  await noter(ANNA, p, "rendez_vous", dans(3));
  assert.equal((await comme(ANNA, "select id from liste_du_jour where id = $1", [p])).length, 0);
  await comme(ANNA, "select changer_date($1, now())", [p]);
  assert.equal((await comme(ANNA, "select rang from liste_du_jour where id = $1", [p]))[0].rang, 1);
  await refuse(noter(ANNA, p, "interesse", dans(-2)), /passée/);
  await refuse(noter(ANNA, p, "interesse", dans(400)), /six prochains mois/);
  await refuse(comme(BILAL, "select changer_date($1, now())", [p]));
});

test("pas de réponse : trois essais, puis un dernier deux mois après", async () => {
  const p = await entreprise();
  await recherche(ANNA, [p]);
  for (let i = 0; i < 3; i++) await noter(ANNA, p, "pas_de_reponse");
  let f = await fiche(p);
  assert.equal(f.canal, "telephone");
  assert.ok(new Date(f.prochain_appel) > new Date(dans(55)));
  assert.ok(new Date(f.reserve_jusqu_au) < new Date(dans(16)));
  await noter(ANNA, p, "pas_de_reponse");
  f = await fiche(p);
  assert.equal(f.canal, "email");
  assert.equal(f.prochain_appel, null);
});

test("une erreur de clic s'annule, une seule fois et par la bonne personne", async () => {
  const p = await entreprise();
  await recherche(ANNA, [p]);
  const quand = dans(5);
  await noter(ANNA, p, "interesse", quand);
  await noter(ANNA, p, "refus");
  await refuse(comme(BILAL, "select annuler_appel($1)", [p]));
  await comme(ANNA, "select annuler_appel($1)", [p]);
  const f = await fiche(p);
  assert.equal(f.statut, "interesse");
  assert.equal(new Date(f.prochain_appel).toISOString(), quand);
  await sql("update appels set cree_le = now() - interval '11 minutes' where prospect_id = $1", [p]);
  await refuse(comme(ANNA, "select annuler_appel($1)", [p]), /ne peut plus/);
});

test("prospect transmis : il reste à l'appelant et il ne change plus son statut", async () => {
  const p = await entreprise();
  await recherche(ANNA, [p]);
  await comme(ANNA, "select transmettre($1,'chaud','très motivé','résumé','rappeler')", [p]);
  await sql("update prospects set reserve_jusqu_au = now() - interval '1 day' where id = $1", [p]);
  await recherche(BILAL, [p]);
  assert.equal((await comme(BILAL, "select id from prospects where id = $1", [p])).length, 0);
  await refuse(noter(ANNA, p, "refus"), /équipe a pris la suite/);
  await comme(ANNA, "update relais set etape = 'signe' where prospect_id = $1", [p]);
  assert.equal((await sql("select etape from relais where prospect_id = $1", [p]))[0].etape, "a_conclure");
  await noter(ADMIN, p, "client");
  assert.equal((await fiche(p)).reserve_a, ANNA.email);
});

test("recherches : seulement dans sa zone, sans pouvoir truquer les chiffres", async () => {
  const lancer = (qui, ville, code) =>
    comme(qui, "insert into recherches (metier, ville, code_insee, nb_trouves, statut) values ('x',$1,$2,500,'terminee') returning *", [ville, code]);
  const [r] = await lancer(ANNA, "Mérignac", "33281");
  assert.equal(r.nb_trouves, 0);
  assert.equal(r.statut, "en_attente");
  assert.equal(r.departement, "33");
  await lancer(ANNA, "Saint-Etienne", "42218");
  await refuse(lancer(ANNA, "Paris", "75056"), /Ta zone est/);
  await lancer(BILAL, "Paris", "75056");
  await refuse(lancer(INCONNU, "Paris", "75056"));
  await comme(ANNA, "delete from recherches where id = $1", [r.id]);
  await comme(ANNA, "update recherches set nb_trouves = 9 where id = $1", [r.id]);
  assert.equal((await sql("select nb_trouves from recherches where id = $1", [r.id]))[0].nb_trouves, 0);
});

test("cagnotte : la base calcule le solde et refuse un montant trop haut", async () => {
  const p = await entreprise();
  const contrat = (signe) =>
    sql("insert into contrats (prospect_id, appelant_email, plan_nom, commission_premier_mois, commission_mensuelle, signe_le) values ($1,$2,'Pro',120,25,$3::date)", [p, ANNA.email, signe]);
  await contrat(dans(-100).slice(0, 10)); // 120 + 3 mois à 25
  const demander = (m) => comme(ANNA, "select demander_versement($1) as numero", [m]);
  await refuse(demander(10), /coordonnées/);
  await comme(ANNA, "insert into facturation (email, nom_legal, siret, adresse, iban) values ($1,'Anna','12345678901234','Rue','FR76')", [ANNA.email]);
  await refuse(demander(195.01), /au plus 195,00/);
  await refuse(demander(-5));
  await refuse(comme(ANNA, "insert into demandes_versement (montant, numero, facture) values (5000,'x','{}')"));
  const [{ numero }] = await demander(100);
  assert.match(numero, /^1234-\d{4}-001$/);
  await refuse(demander(95.01), /au plus 95,00/);
  const [d] = await comme(ANNA, "select * from demandes_versement");
  assert.equal(d.facture.client_siren, "108 858 622");
  assert.equal(d.facture.detail.length, 1);
  assert.equal(Number(d.facture.detail[0].acquis), 195);
  await comme(ANNA, "update demandes_versement set montant = 900, statut = 'payee' where id = $1", [d.id]);
  assert.equal(Number((await sql("select montant from demandes_versement"))[0].montant), 100);
  await comme(BILAL, "select annuler_demande($1)", [d.id]);
  assert.equal((await sql("select statut from demandes_versement"))[0].statut, "en_attente");
  await comme(ANNA, "select annuler_demande($1)", [d.id]);
  await demander(195);
  // Un seul contrat en cours par client, et un client signé ne s'efface pas.
  await refuse(contrat(dans(0).slice(0, 10)), /contrats_un_seul_en_cours/);
  await refuse(sql("delete from prospects where id = $1", [p]));
});

test("une personne hors de l'équipe ne voit et ne fait rien", async () => {
  const p = await entreprise();
  assert.equal((await comme(INCONNU, "select id from prospects")).length, 0);
  assert.equal((await comme(INCONNU, "select id from opposition")).length, 0);
  await refuse(noter(INCONNU, p, "refus"), /Accès refusé/);
  await refuse(comme(INCONNU, "select prendre($1)", [p]));
});

test("accueil : chacun fixe son objectif et coche ses étapes, sans toucher à son rôle", async () => {
  await comme(ANNA, "select fixer_objectif(30)");
  await comme(ANNA, "select cocher_demarrage('guide', true)");
  await refuse(comme(ANNA, "select cocher_demarrage('role', true)"));
  await refuse(comme(INCONNU, "select fixer_objectif(30)"));
  const [m] = await sql("select * from equipe where email = $1", [ANNA.email]);
  assert.deepEqual([m.objectif_semaine, m.demarrage, m.role], [30, { guide: true }, "appelant"]);
  assert.equal((await sql("select objectif_semaine from equipe where email = $1", [BILAL.email]))[0].objectif_semaine, null);
});

test("appels du jour : à rang égal, l'entreprise dont le site a un problème passe d'abord", async () => {
  const [vide, riche] = [await entreprise(), await entreprise()];
  await recherche(BILAL, [vide, riche]);
  await sql("update prospects set domaine = 'exemple.fr', donnees = $2 where id = $1", [
    riche, JSON.stringify({ site: { mobile: false, vitesse: { score_mobile: 32 } }, registre: { date_creation: "2010-01-01", tranche_effectif_salarie: "02" } }),
  ]);
  const lignes = await comme(BILAL, "select id, priorite from liste_du_jour where id in ($1, $2) order by rang, priorite desc", [vide, riche]);
  assert.deepEqual(lignes.map((l) => [l.id, l.priorite]), [[riche, 7], [vide, 0]]);
});

test("contrat terminé : plus d'appels ni de recherches, mais la cagnotte et les clients signés restent", async () => {
  const PARTI = { id: uuid(9), email: "parti@test.fr" };
  await sql("insert into auth.users (id, email) values ($1, $2)", [PARTI.id, PARTI.email]);
  await sql("insert into equipe (email, nom, role) values ($1, 'Parti', 'appelant')", [PARTI.email]);
  const [libre, signe] = [await entreprise(), await entreprise()];
  await recherche(PARTI, [libre, signe]);
  await sql(
    "insert into contrats (prospect_id, appelant_email, plan_nom, commission_premier_mois, commission_mensuelle, signe_le) values ($1, $2, 'Pro', 120, 25, current_date - 20)",
    [signe, PARTI.email],
  );
  const vus = async () => (await comme(PARTI, "select id from prospects order by id")).map((x) => x.id);
  assert.deepEqual(await vus(), [libre, signe]);
  await sql("update equipe set fin_contrat = current_date - 2 where email = $1", [PARTI.email]);
  assert.deepEqual(await vus(), [signe]);
  await refuse(noter(PARTI, libre, "refus"), /ne fait pas partie des tiens/);
  await refuse(recherche(PARTI, []), /contrat est terminé/);
  await noter(BILAL, libre, "a_rappeler", dans(2)).catch(() => {});
  await recherche(BILAL, [libre]);
  assert.equal((await fiche(libre)).reserve_a, BILAL.email); // la réservation s'est libérée
  await sql("insert into facturation (email, nom_legal, siret, adresse, iban) values ($1, 'Parti', '12345678900012', 'Bordeaux', 'FR76')", [PARTI.email]);
  await comme(PARTI, "select demander_versement(120)");
  await refuse(comme(PARTI, "select demander_versement(1)"), /au plus/);
  await refuse(comme(PARTI, "update equipe set fin_contrat = null where email = $1 returning email", [PARTI.email]).then((r) => assert.ok(r.length)));
});

test("une entreprise de la sélection reste invisible des appelants, même trouvée par leur recherche", async () => {
  const id = await entreprise();
  await sql("update prospects set selection_rang = 1 where id = $1", [id]);
  await recherche(ANNA, [id]);
  const vue = (qui) => comme(qui, "select id from prospects where id = $1", [id]);
  assert.equal((await vue(ANNA)).length, 0);
  assert.equal((await comme(ANNA, "select id from liste_du_jour where id = $1", [id])).length, 0);
  await refuse(noter(ANNA, id, "interesse"));
  assert.equal((await vue(ADMIN)).length, 1);
  // Un responsable peut quand même la confier à quelqu'un.
  await comme(ADMIN, "update prospects set attribue_a = $2, attribue_le = now() where id = $1", [id, ANNA.email]);
  assert.equal((await vue(ANNA)).length, 1);
});
