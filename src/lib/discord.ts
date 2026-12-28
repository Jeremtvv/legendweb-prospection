// Ce que le site écrit sur le Discord de l'équipe. Sans import : ces textes et cet envoi sont testés seuls.
// Jamais de nom, téléphone, email ou site d'un prospect, d'un client ou d'un candidat, ni d'IBAN.
// L'adresse d'un webhook est un secret : elle vient de Vercel et ne doit jamais apparaître dans un message d'erreur.

export type Salon = "alertes" | "activite" | "victoires";
export type Envoi = { salon: Salon; texte: string };

const VARIABLES: Record<Salon, string> = {
  alertes: "DISCORD_WEBHOOK_ALERTES", // privé, responsables
  activite: "DISCORD_WEBHOOK_ACTIVITE", // lu par les appelants : aucune personne nommée, aucun montant
  victoires: "DISCORD_WEBHOOK_VICTOIRES", // lu par les appelants : pareil
};
const ADRESSE = /^https:\/\/(?:(?:ptb|canary)\.)?discord(?:app)?\.com\/api\/(?:v\d+\/)?webhooks\/\d+\/[\w-]+$/;
const FAUX_DISCORD = /^http:\/\/localhost:\d+\/[\w/-]+$/; // pour les essais sur son ordinateur

function adresse(salon: Salon): string | null {
  const url = process.env[VARIABLES[salon]]?.trim();
  if (!url) return null;
  if (ADRESSE.test(url) || (process.env.NODE_ENV !== "production" && FAUX_DISCORD.test(url))) return url;
  console.error(`Discord : ${VARIABLES[salon]} n'est pas une adresse de webhook`);
  return null;
}

export const discordBranche = () => (Object.keys(VARIABLES) as Salon[]).some((s) => adresse(s));

// Un texte saisi par quelqu'un : pas de mention, de lien ni de mise en forme Discord.
export const neutre = (texte: string, max = 100) =>
  texte
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max)
    .replace(/[\\*_~`|<>[\]()#]/g, "\\$&")
    .replace(/@/g, "@\u200b")
    .replace(/:\/\//g, ":\u200b//");

const EMOJIS: Record<string, string> = {
  connexion: "🟢",
  candidature: "📥",
  recherche_lancee: "🔎",
  prospect_transmis: "🔥",
  contrat_signe: "🏆",
  contrat_resilie: "📉",
  virement_confirme: "💸",
  versement_demande: "💶",
  iban_modifie: "🏦",
  acces_coupe: "🔒",
  acces_rendu: "🔓",
  email_envoye: "✉️",
  export_clients: "📁",
};
// Le nom de l'entreprise ou de la personne contactée reste sur le site, même si on nous le donne.
const SANS_DETAIL = ["prospect_transmis", "contrat_signe", "contrat_resilie", "email_envoye", "candidature", "iban_modifie"];

export type Fait = {
  action: string;
  libelle: string;
  qui?: string | null; // le membre de l'équipe
  cible?: string | null;
  montant?: string | null;
  lien?: string | null;
};

// Une action du site → ce qui part, et dans quel salon.
export function envois(f: Fait): Envoi[] {
  const cible = f.cible && !SANS_DETAIL.includes(f.action) ? neutre(f.cible) : null;
  const detail = [cible, f.montant].filter(Boolean).join(", ");
  const titre = `**${f.libelle}**${detail ? ` : ${detail}` : ""}`;
  const alerte = `${EMOJIS[f.action] ?? "🔧"} ${titre}${f.qui ? `\nPar ${neutre(f.qui)}` : ""}${f.lien ? `\n<${f.lien}>` : ""}`;
  const partent: Envoi[] = [{ salon: "alertes", texte: alerte }];

  if (f.action === "recherche_lancee" && cible) {
    partent.push({ salon: "activite", texte: `🔎 Nouvelle recherche lancée : ${cible}` });
  } else if (f.action === "prospect_transmis") {
    partent.push({ salon: "activite", texte: "🔥 Un prospect intéressé vient d'être transmis aux responsables." });
  } else if (f.action === "membre_ajoute") {
    partent.push({ salon: "activite", texte: "👋 Une nouvelle personne rejoint l'équipe. Bienvenue !" });
  } else if (f.action === "contrat_signe") {
    partent.push({ salon: "victoires", texte: "🏆 **Un nouveau client vient de signer !** Bravo à toute l'équipe." });
  }
  return partent;
}

// Le bilan part quand un responsable ouvre l'outil pour la première fois de la journée. Il couvre les jours
// finis depuis le jour du bilan précédent, donc un week-end sans connexion n'est pas perdu.
// « connexions » : celles des responsables, de la plus ancienne à la plus récente.
// « minuits » : minuit aujourd'hui, puis hier, avant-hier… Rend le rang du minuit où commence le bilan, ou null.
export function debutBilan(connexions: { email: string; debut: string }[], moi: string, minuits: string[], maintenant: number): number | null {
  const instants = minuits.map((m) => Date.parse(m));
  const premiere = connexions.find((c) => Date.parse(c.debut) >= instants[0]);
  if (!premiere || premiere.email !== moi || maintenant - Date.parse(premiere.debut) > 30_000) return null;
  const precedente = connexions.filter((c) => Date.parse(c.debut) < instants[0]).at(-1);
  if (!precedente) return minuits.length - 1;
  const rang = instants.findIndex((m) => m <= Date.parse(precedente.debut));
  return rang < 0 ? minuits.length - 1 : rang;
}

export type Chiffres = { appels: number; rendezVous: number; transmis: number; signes: number };

// Seulement ce qui a eu lieu : une journée sans rien n'envoie pas de bilan.
export function texteBilan(periode: string, c: Chiffres): string | null {
  const n = (x: number, un: string, plusieurs: string) => (x > 0 ? `**${x}** ${x > 1 ? plusieurs : un}` : null);
  const lignes = [
    n(c.appels, "appel passé", "appels passés"),
    n(c.rendezVous, "rendez-vous pris", "rendez-vous pris"),
    n(c.transmis, "prospect transmis", "prospects transmis"),
    n(c.signes, "client signé", "clients signés"),
  ].filter(Boolean);
  return lignes.length ? `📊 **Bilan de l'équipe, ${periode}**\n${lignes.join("\n")}` : null;
}

// Envoie un message. Ne lève jamais d'erreur : une panne de Discord se lit seulement dans les journaux de Vercel.
export async function envoyerDiscord({ salon, texte }: Envoi): Promise<boolean> {
  const url = adresse(salon);
  if (!url) return false;
  try {
    for (let essai = 0; ; essai++) {
      const r = await fetch(url, {
        method: "POST",
        headers: { "content-type": "application/json" },
        // Personne n'est notifié par une mention, et aucun aperçu de lien ne s'affiche.
        body: JSON.stringify({ content: texte.slice(0, 2000), allowed_mentions: { parse: [] }, flags: 4 }),
        redirect: "error",
        signal: AbortSignal.timeout(5_000),
      });
      if (r.ok) return true;
      // Trop de messages d'un coup : Discord dit combien de secondes attendre. Un seul nouvel essai.
      const attente = r.status === 429 && essai === 0 ? Number(r.headers.get("retry-after")) : NaN;
      if (!(attente >= 0 && attente <= 5)) {
        console.error(`Discord : envoi refusé (${salon})`, r.status);
        return false;
      }
      await new Promise((ok) => setTimeout(ok, attente * 1000));
    }
  } catch (e) {
    console.error(`Discord : injoignable (${salon})`, (e as Error).name);
    return false;
  }
}
