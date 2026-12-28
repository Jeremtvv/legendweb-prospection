// Ce que le site écrit sur Discord : rien sur les prospects, aucune personne montrée du doigt, et jamais de blocage.
import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import { debutBilan, discordBranche, envois, envoyerDiscord, neutre, texteBilan } from "../src/lib/discord.ts";

const VARIABLES = ["DISCORD_WEBHOOK_ALERTES", "DISCORD_WEBHOOK_ACTIVITE", "DISCORD_WEBHOOK_VICTOIRES"];
const SECRET = "https://discord.com/api/webhooks/123/jeton-secret";
const vraiFetch = globalThis.fetch;
const vraiErreur = console.error;
afterEach(() => {
  VARIABLES.forEach((v) => delete process.env[v]);
  globalThis.fetch = vraiFetch;
  console.error = vraiErreur;
});
const reponses = (...liste) => {
  const recus = [];
  globalThis.fetch = async (url, o) => {
    recus.push({ url, ...JSON.parse(o.body) });
    const r = liste[Math.min(recus.length, liste.length) - 1];
    if (r instanceof Error) throw r;
    return r;
  };
  return recus;
};
const journaux = () => {
  const lignes = [];
  console.error = (...a) => lignes.push(a.join(" "));
  return lignes;
};
const ok = () => new Response(null, { status: 204 });

test("le nom d'un prospect, d'un client ou d'un candidat ne part jamais, même donné par erreur", () => {
  for (const action of ["prospect_transmis", "contrat_signe", "contrat_resilie", "email_envoye", "candidature", "iban_modifie"]) {
    for (const e of envois({ action, libelle: "Action", qui: "Anna", cible: "Garage Martin" })) {
      assert.ok(!e.texte.includes("Garage"), `${action} : ${e.texte}`);
    }
  }
});

test("les salons des appelants ne montrent ni personne, ni montant, ni lien", () => {
  const actions = ["connexion", "candidature", "recherche_lancee", "prospect_transmis", "contrat_signe", "contrat_resilie", "virement_confirme",
    "versement_demande", "iban_modifie", "membre_ajoute", "acces_coupe", "acces_rendu", "role_modifie", "fin_contrat", "tarif_modifie",
    "tarif_supprime", "bonus_modifie", "bonus_supprime", "email_envoye", "export_clients"];
  const publics = {};
  for (const action of actions) {
    const tous = envois({ action, libelle: action, qui: "Anna", cible: "Cible", montant: "50 €", lien: "https://site.fr/x" });
    assert.equal(tous.filter((e) => e.salon === "alertes").length, 1, action);
    for (const e of tous.filter((x) => x.salon !== "alertes")) {
      publics[action] = e.salon;
      assert.doesNotMatch(e.texte, /Anna|€|https/, action);
      if (action !== "recherche_lancee") assert.doesNotMatch(e.texte, /Cible/, action);
    }
  }
  assert.deepEqual(publics, { recherche_lancee: "activite", prospect_transmis: "activite", contrat_signe: "victoires", membre_ajoute: "activite" });
});

test("l'alerte dit qui, quoi et combien", () => {
  assert.equal(
    envois({ action: "virement_confirme", libelle: "Virement confirmé", qui: "Kylian", cible: "Anna", montant: "50 €", lien: "https://site.fr/argent" })[0].texte,
    "💸 **Virement confirmé** : Anna, 50 €\nPar Kylian\n<https://site.fr/argent>",
  );
  assert.equal(envois({ action: "candidature", libelle: "Nouvelle candidature" })[0].texte, "📥 **Nouvelle candidature**");
});

test("les mentions, les liens et la mise en forme sont neutralisés", async () => {
  const t = neutre("@everyone <@123> **gras** https://piege.fr");
  assert.doesNotMatch(t, /@everyone|@123|https:\/\/|(^|[^\\])[*<]/);
  process.env.DISCORD_WEBHOOK_ALERTES = SECRET;
  const recus = reponses(ok());
  assert.equal(await envoyerDiscord({ salon: "alertes", texte: "Bonjour" }), true);
  assert.deepEqual(recus[0].allowed_mentions, { parse: [] });
});

test("sans variable, ou avec une adresse qui n'est pas celle de Discord, rien ne part", async () => {
  const recus = reponses(ok());
  const lignes = journaux();
  assert.equal(discordBranche(), false);
  assert.equal(await envoyerDiscord({ salon: "alertes", texte: "x" }), false);
  process.env.DISCORD_WEBHOOK_ALERTES = "https://discord.com.piege.fr/api/webhooks/1/jeton-secret";
  assert.equal(discordBranche(), false);
  assert.equal(await envoyerDiscord({ salon: "alertes", texte: "x" }), false);
  assert.equal(recus.length, 0);
  assert.ok(lignes.length && lignes.every((l) => !l.includes("secret")));
});

test("Discord en panne : pas d'erreur, et l'adresse secrète n'est pas dans les journaux", async () => {
  process.env.DISCORD_WEBHOOK_ALERTES = SECRET;
  const lignes = journaux();
  reponses(new Error(`échec ${SECRET}`));
  assert.equal(await envoyerDiscord({ salon: "alertes", texte: "x" }), false);
  reponses(new Response(SECRET, { status: 404 }));
  assert.equal(await envoyerDiscord({ salon: "alertes", texte: "x" }), false);
  assert.equal(lignes.length, 2);
  assert.ok(lignes.every((l) => !l.includes("secret")));
});

test("trop de messages d'un coup : un seul nouvel essai, et pas si l'attente est longue", async () => {
  process.env.DISCORD_WEBHOOK_ALERTES = SECRET;
  journaux();
  const trop = (s) => new Response(null, { status: 429, headers: { "retry-after": s } });
  let recus = reponses(trop("0.01"), ok());
  assert.equal(await envoyerDiscord({ salon: "alertes", texte: "x" }), true);
  assert.equal(recus.length, 2);
  recus = reponses(trop("0.01"));
  assert.equal(await envoyerDiscord({ salon: "alertes", texte: "x" }), false);
  assert.equal(recus.length, 2);
  recus = reponses(trop("60"));
  assert.equal(await envoyerDiscord({ salon: "alertes", texte: "x" }), false);
  assert.equal(recus.length, 1);
});

test("le bilan part une fois, à la première connexion d'un responsable, sans perdre un jour", () => {
  const minuits = Array.from({ length: 8 }, (_, i) => new Date(Date.UTC(2026, 11, 27 - i, 23)).toISOString()); // minuit à Paris
  const maintenant = Date.parse("2026-12-28T08:00:05Z");
  const c = (email, debut) => ({ email, debut });
  const moi = c("k@test.fr", "2026-12-28T08:00:00Z");
  const bilan = (liste, qui = "k@test.fr", quand = maintenant) => debutBilan(liste, qui, minuits, quand);
  assert.equal(bilan([c("j@test.fr", "2026-12-27T09:00:00Z"), moi]), 1); // hier
  assert.equal(bilan([c("j@test.fr", "2026-12-25T22:30:00Z"), moi]), 3); // vendredi soir : du vendredi au dimanche
  assert.equal(bilan([moi]), 7);
  assert.equal(bilan([c("j@test.fr", "2026-12-28T06:00:00Z"), moi]), null); // l'autre responsable est déjà passé
  assert.equal(bilan([moi], "k@test.fr", maintenant + 60_000), null); // déjà envoyé à l'ouverture
  assert.equal(bilan([c("k@test.fr", "2026-12-27T22:50:00Z")]), null); // une connexion qui a passé minuit
});

test("le bilan ne montre que ce qui a eu lieu", () => {
  assert.equal(texteBilan("lundi 28 décembre", { appels: 12, rendezVous: 1, transmis: 0, signes: 2 }),
    "📊 **Bilan de l'équipe, lundi 28 décembre**\n**12** appels passés\n**1** rendez-vous pris\n**2** clients signés");
  assert.equal(texteBilan("lundi", { appels: 0, rendezVous: 0, transmis: 0, signes: 0 }), null);
});
