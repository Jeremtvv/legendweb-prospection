// Questions sur une fiche : qui y a droit, le plafond de dépense, la lecture du site et les aides « où le voir ».
import assert from "node:assert/strict";
import { before, test } from "node:test";
import { adresseAcceptee, adressePublique, lireHtml } from "../src/lib/lire-site.ts";
import { ouVoir } from "../src/lib/ou-voir.ts";
import { commeMembre, commeVisiteur, creerBase } from "./base.mjs";

let db, fiche;
const chef = { id: "00000000-0000-4000-8000-000000000001", email: "chef@test.fr" };
const chef2 = { id: "00000000-0000-4000-8000-000000000002", email: "chef2@test.fr" };
const appelant = { id: "00000000-0000-4000-8000-000000000003", email: "appelant@test.fr" };
const sql = async (q, p) => (await db.query(q, p)).rows;
const reserver = async (qui, cout = 5000) => (await commeMembre(db, qui, "select reserver_question($1, 'Pourquoi ?', $2) as id", [fiche, cout]))[0].id;
const terminer = (qui, id, reponse, cout) => commeMembre(db, qui, "select terminer_question($1, $2, $3)", [id, reponse, cout]);

before(async () => {
  db = await creerBase();
  for (const c of [chef, chef2, appelant]) {
    await sql("insert into auth.users (id, email) values ($1, $2)", [c.id, c.email]);
    await sql("insert into equipe (email, nom, role) values ($1, $1, $2)", [c.email, c === appelant ? "appelant" : "admin"]);
  }
  fiche = (await sql("insert into prospects (nom) values ('Essai') returning id"))[0].id;
});

test("un appelant ou un visiteur ne pose rien et ne lit rien", async () => {
  const id = await reserver(chef);
  await terminer(chef, id, "Parce que.", 900);
  await assert.rejects(reserver(appelant), /Réservé/);
  await assert.rejects(terminer(appelant, id, "x", 0), /Réservé/);
  assert.equal((await commeMembre(db, appelant, "select * from questions_fiche")).length, 0);
  await assert.rejects(commeVisiteur(db, "select * from questions_fiche"), /permission denied/);
  await assert.rejects(commeVisiteur(db, "select reserver_question($1, 'x', 5000)", [fiche]), /permission denied/);
  assert.equal((await commeMembre(db, chef2, "select * from questions_fiche")).length, 1);
});

test("on ne change ni une réponse déjà rangée, ni celle d'un autre, ni la table en direct", async () => {
  const id = await reserver(chef);
  await terminer(chef2, id, "Pas la mienne", 0);
  await terminer(chef, id, "Première", 700);
  await terminer(chef, id, "Deuxième", 0);
  assert.deepEqual(await sql("select reponse, cout from questions_fiche where id = $1", [id]), [{ reponse: "Première", cout: 700 }]);
  await assert.rejects(commeMembre(db, chef, "update questions_fiche set cout = 0"), /permission denied/);
  await assert.rejects(commeMembre(db, chef, "delete from questions_fiche"), /permission denied/);
});

test("le plafond du mois bloque avant l'appel, et repart le mois suivant", async () => {
  await sql("delete from questions_fiche");
  const id = await reserver(chef, 1_990_000);
  assert.ok(id);
  assert.ok(await reserver(chef, 5000));
  assert.ok(await reserver(chef2, 5000));
  assert.equal(await reserver(chef, 5000), null);
  await terminer(chef, id, "Moins cher que prévu", 1000);
  assert.ok(await reserver(chef, 5000));
  await sql("update questions_fiche set cout = 2000000");
  assert.equal(await reserver(chef), null);
  await sql("update questions_fiche set cree_le = now() - interval '32 days'");
  assert.ok(await reserver(chef));
  await assert.rejects(reserver(chef, 0), /Coût invalide/);
});

test("le site n'est lu que sur internet, jamais sur une machine interne", () => {
  for (const ip of ["127.0.0.1", "10.1.2.3", "169.254.169.254", "172.20.0.1", "192.168.1.1", "0.0.0.0", "100.64.0.1", "::1", "fd00::1", "fe80::1", "::ffff:127.0.0.1", "2002:7f00:1::"])
    assert.equal(adressePublique(ip), false, ip);
  for (const ip of ["213.186.33.5", "2001:41d0:1::1"]) assert.equal(adressePublique(ip), true, ip);
  for (const u of ["http://127.0.0.1/", "http://[::1]/", "http://localhost/", "https://a.fr:8080/", "ftp://a.fr/", "https://moi:x@a.fr/"])
    assert.equal(adresseAcceptee(new URL(u)), false, u);
  assert.equal(adresseAcceptee(new URL("https://decker-trunfio.com/")), true);
});

test("ce qui est invisible est séparé de ce qui se lit sur la page", () => {
  const p = lireHtml(
    "https://a.fr/",
    `<html><head><title>Accueil &amp; bienvenue</title><meta content="Motos : l'essai" name="description"></head>
     <body><!-- <h1>vieux</h1> --><script>var x = "caché"</script><header>Menu</header><h1>Chauffage <b>Boulay</b></h1><img src=a><img src=b alt="Une chaudi&egrave;re"></body></html>`,
  );
  assert.equal(p.titre, "Accueil & bienvenue");
  assert.equal(p.description, "Motos : l'essai");
  assert.deepEqual(p.h1, ["Chauffage Boulay"]);
  assert.deepEqual([p.images, p.images_sans_description], [2, 1]);
  assert.equal(p.texte, "Menu Chauffage Boulay");
});

test("chaque constat courant dit où le voir", () => {
  const u = "https://decker-trunfio.com";
  const aide = (t) => ouVoir(t, u);
  const motos = aide("La description que le site donne à Google parle de motos : « Hyosung France . 125 GTR-C ».");
  assert.equal(motos.invisible, true);
  assert.equal(motos.code, "view-source:https://decker-trunfio.com/");
  assert.match(motos.ou, /rangé dans le code, pour Google/);
  assert.match(aide("Le titre de l'accueil dit « SARL DECKER » : pas un mot sur le métier.").ou, /onglet/);
  assert.match(aide("La page d'accueil n'a pas de grand titre repéré par Google (balise H1).").ou, /<h1/);
  assert.equal(aide("Nous n'avons pas trouvé de plan du site pour Google (sitemap).").lien.url, "https://decker-trunfio.com/sitemap.xml");
  assert.match(aide("Sur l'accueil, 7 images sur 7 n'ont pas de description : Google ne sait pas ce qu'elles montrent.").ou, /alt=/);
  assert.equal(aide("Leurs pages sont très courtes : « La description » (113 mots)."), null);
  assert.equal(aide("Un titre de l'accueil a une faute : « Des marques pour tout les goûts ! »."), null);
  assert.equal(ouVoir("Pas de description pour Google sur la page d'accueil", "javascript:alert(1)").code, undefined);
});
