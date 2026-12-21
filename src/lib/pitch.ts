import Anthropic from "@anthropic-ai/sdk";
import { type AnalyseSite, type Registre, dateJour, libelleForme } from "@/lib/fiche";
import { libelleTranche, nomPropre } from "@/lib/recherches";

// Claude Haiku par défaut : le moins cher. PITCH_MODELE permet de changer sans toucher au code.
export const MODELE_PITCH = process.env.PITCH_MODELE || "claude-haiku-5-5";

// Le pitch tel qu'il est gardé dans prospects.donnees.pitch.
export type Pitch = {
  accroche: string;
  constats: { texte: string; source: string }[];
  question: string;
  objectif: string;
  objections: { objection: string; reponse: string }[];
  repondeur: string;
  modele: string;
  date: string;
  faits: number;
};

export type Fait = { texte: string; source: string };

type Prospect = {
  nom: string;
  metier: string | null;
  ville: string | null;
  domaine: string | null;
  donnees: { registre?: Registre; site?: AnalyseSite } | null;
};

// Les faits de la fiche, chacun avec sa source. C'est tout ce que Claude a le droit d'utiliser.
export function faitsDeLaFiche(p: Prospect): Fait[] {
  const faits: Fait[] = [];
  const reg = p.donnees?.registre ?? {};
  const site = p.donnees?.site;
  const registre = "Registre des entreprises (API Recherche d'entreprises)";

  faits.push({ texte: `Entreprise : ${p.nom}`, source: registre });
  if (p.metier) faits.push({ texte: `Métier : ${p.metier}`, source: "Recherche lancée dans l'outil" });
  if (p.ville) faits.push({ texte: `Ville : ${nomPropre(p.ville)}`, source: registre });
  const dirigeant = (reg.dirigeants ?? []).find((d) => d.prenoms || d.nom);
  if (dirigeant) {
    faits.push({
      texte: `Dirigeant : ${nomPropre(dirigeant.prenoms)} ${nomPropre(dirigeant.nom)}`.trim() +
        (dirigeant.qualite ? ` (${dirigeant.qualite})` : ""),
      source: registre,
    });
  }
  const forme = libelleForme(reg.nature_juridique);
  if (forme && forme !== "—") faits.push({ texte: `Forme juridique : ${forme}`, source: registre });
  if (reg.date_creation) faits.push({ texte: `Créée le ${dateJour(reg.date_creation)}`, source: registre });
  if (reg.tranche_effectif_salarie !== undefined) {
    faits.push({ texte: `Effectif : ${libelleTranche(reg.tranche_effectif_salarie)}`, source: registre });
  }

  if (!p.domaine) {
    faits.push({ texte: "Aucun site internet trouvé pour l'instant", source: "Fiche de l'outil (site non renseigné)" });
    return faits;
  }
  if (!site || site.erreur) {
    faits.push({ texte: `Site internet : ${p.domaine}`, source: "Fiche de l'outil" });
    if (site?.erreur) faits.push({ texte: `Le site n'a pas pu être lu : ${site.erreur}`, source: "Analyse du site" });
    return faits;
  }
  const analyse = `Analyse du site${site.date ? ` le ${dateJour(site.date)}` : ""}`;
  faits.push({ texte: `Site internet : ${p.domaine}`, source: analyse });
  if (site.https === false) faits.push({ texte: "Le site n'est pas sécurisé (pas de https)", source: analyse });
  if (site.mobile === false) faits.push({ texte: "Le site n'est pas adapté au téléphone (pas de balise viewport)", source: analyse });
  if (site.cms) faits.push({ texte: `Site fait avec ${site.cms}`, source: analyse });
  if (site.annee_copyright) faits.push({ texte: `Année affichée en bas du site : ${site.annee_copyright}`, source: analyse });
  if (site.dernier_contenu) faits.push({ texte: `Dernière mise à jour du contenu connue : ${dateJour(site.dernier_contenu)}`, source: `${analyse} (plan du site)` });
  if (site.agence) faits.push({ texte: `Site réalisé par : ${site.agence.nom}`, source: `${analyse} (pied de page)` });
  if (site.donnees_structurees && site.donnees_structurees.length === 0) {
    faits.push({ texte: "Aucune donnée structurée pour Google (schema.org) sur la page d'accueil", source: analyse });
  }
  if (site.robots_ia_bloques?.length) {
    faits.push({ texte: `Le site bloque ces robots d'IA : ${site.robots_ia_bloques.join(", ")}`, source: `${analyse} (robots.txt)` });
  }
  if (!site.description) faits.push({ texte: "Pas de description pour Google sur la page d'accueil", source: analyse });
  const v = site.vitesse;
  if (v?.score_mobile != null) {
    faits.push({
      texte: `Score de vitesse sur mobile : ${v.score_mobile}/100` + (v.lcp ? `, affichage du contenu principal en ${v.lcp}` : ""),
      source: "Google PageSpeed Insights",
    });
  }
  if (site.reseaux && Object.keys(site.reseaux).length) {
    faits.push({ texte: `Réseaux liés au site : ${Object.keys(site.reseaux).join(", ")}`, source: analyse });
  }
  return faits;
}

const SYSTEME =
  "Tu prépares, en français, le pitch d'un appel de prospection téléphonique pour Legend Web, un service " +
  "qui aide les entreprises à se faire trouver sur internet : référencement sur Google et Google Maps (SEO, SEO local) " +
  "et présence dans les réponses des IA comme ChatGPT et Gemini (GEO), avec un suivi de cette visibilité. " +
  "Legend Web optimise le site du client de l'intérieur, pour que Google et les IA comme ChatGPT le comprennent mieux et le trouvent " +
  "plus facilement ; rien ne change sans l'accord du client. Décris l'offre ainsi, sans la réduire à « quelques modifications » ou " +
  "« des titres ». Si le prospect demande le détail : l'audit le montre, puis un responsable l'explique. Legend Web ne refait pas les sites et n'en crée pas : ne propose jamais de refonte. " +
  "Les constats servent à montrer ce qui empêche l'entreprise d'être bien trouvée. L'appelant ne vend pas : " +
  "n'écris jamais de prix, de forfait, de remise ni de durée d'engagement. Si le prospect demande le prix, l'appelant répond que les prix sont affichés " +
  "sur legendweb.fr, où il peut aussi lancer son audit gratuit. " +
  "L'appel vise une seule chose : obtenir l'accord pour un audit gratuit de sa visibilité sur Google et dans les IA (ou, sans site, un échange sur " +
  "la présence en ligne). On ne vend pas pendant ce premier appel. " +
  "L'audit, c'est le client qui le lance lui-même sur legendweb.fr (bouton « Audit gratuit ») avec l'adresse de son site et son email ; " +
  "il reçoit le rapport sous 24 h. L'appelant lui donne le lien : ne dis jamais qu'on lui envoie un audit déjà fait. " +
  "Règles strictes : n'utilise que les faits fournis, n'invente aucun chiffre, aucun nom, aucune position Google, " +
  "aucun concurrent, aucun avis client. Ne promets aucun résultat ni aucune place sur Google. " +
  "Chaque constat reprend un fait fourni et recopie sa source telle quelle. S'il y a moins de 3 faits utiles, " +
  "donne moins de constats plutôt que d'en inventer. " +
  "Ton : simple, poli, direct, phrases courtes à dire à voix haute, vouvoiement, pas de jargon (dis « Google » " +
  "plutôt que « SEO »), pas d'emoji.";

const SCHEMA = {
  type: "object",
  properties: {
    accroche: { type: "string", description: "1 à 2 phrases d'ouverture, avec le prénom du dirigeant s'il est connu" },
    constats: {
      type: "array",
      description: "Au plus 3 constats concrets tirés des faits, chiffrés quand le fait l'est",
      items: {
        type: "object",
        properties: { texte: { type: "string" }, source: { type: "string" } },
        required: ["texte", "source"],
        additionalProperties: false,
      },
    },
    question: { type: "string", description: "Une question d'ouverture qui fait parler le prospect" },
    objectif: { type: "string", description: "La phrase pour proposer l'audit gratuit et lui donner le lien (sans site : pour proposer un échange)" },
    objections: {
      type: "array",
      description: "3 objections probables et la réponse à chacune",
      items: {
        type: "object",
        properties: { objection: { type: "string" }, reponse: { type: "string" } },
        required: ["objection", "reponse"],
        additionalProperties: false,
      },
    },
    repondeur: { type: "string", description: "Message de répondeur de 20 secondes au plus" },
  },
  required: ["accroche", "constats", "question", "objectif", "objections", "repondeur"],
  additionalProperties: false,
} as const;

export class PitchImpossible extends Error {}

export async function ecrirePitch(p: Prospect): Promise<Pitch> {
  if (!process.env.ANTHROPIC_API_KEY) {
    throw new PitchImpossible("La préparation de pitch n'est pas encore activée sur ce serveur.");
  }
  const faits = faitsDeLaFiche(p);
  const consigne =
    "Faits de la fiche (texte — source) :\n" +
    faits.map((f) => `- ${f.texte} — ${f.source}`).join("\n") +
    "\n\nPrépare le pitch d'appel.";

  const client = new Anthropic();
  let r: Anthropic.Message;
  try {
    r = await client.messages.create({
      model: MODELE_PITCH,
      max_tokens: 4000,
      system: SYSTEME,
      messages: [{ role: "user", content: consigne }],
      output_config: { effort: "low", format: { type: "json_schema", schema: SCHEMA } },
    });
  } catch (e) {
    if (e instanceof Anthropic.AuthenticationError) throw new PitchImpossible("La préparation de pitch est mal configurée : préviens un responsable.");
    if (e instanceof Anthropic.RateLimitError) throw new PitchImpossible("Trop de pitchs demandés d'un coup : réessaie dans une minute.");
    if (e instanceof Anthropic.APIError) throw new PitchImpossible(`Le pitch n'a pas pu être préparé (erreur ${e.status ?? "inconnue"}) : réessaie.`);
    throw new PitchImpossible("Service de pitch injoignable : réessaie plus tard.");
  }
  if (r.stop_reason === "refusal") throw new PitchImpossible("Le pitch n'a pas pu être préparé pour cette entreprise.");
  if (r.stop_reason === "max_tokens") throw new PitchImpossible("Pitch incomplet : réessaie.");
  const texte = r.content.find((b) => b.type === "text")?.text ?? "";
  let j: Omit<Pitch, "modele" | "date" | "faits">;
  try {
    j = JSON.parse(texte);
  } catch {
    throw new PitchImpossible("Pitch illisible : réessaie.");
  }
  // Une source qui n'est pas celle d'un fait fourni est écartée avec son constat.
  const sources = new Set(faits.map((f) => f.source));
  return {
    accroche: j.accroche,
    constats: (j.constats ?? []).filter((c) => sources.has(c.source)).slice(0, 3),
    question: j.question,
    objectif: j.objectif,
    objections: (j.objections ?? []).slice(0, 4),
    repondeur: j.repondeur,
    modele: r.model,
    date: new Date().toISOString(),
    faits: faits.length,
  };
}
