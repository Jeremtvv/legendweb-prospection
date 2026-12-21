import Anthropic from "@anthropic-ai/sdk";
import { pointsAudit } from "@/lib/audit";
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
  const analyse = `Audit du site${site.date ? ` le ${dateJour(site.date)}` : ""}`;
  faits.push({ texte: `Site internet : ${p.domaine}`, source: analyse });
  if (site.audit?.pages_lues) faits.push({ texte: `Pages lues pendant l'audit : ${site.audit.pages_lues}`, source: analyse });
  // Les mêmes points que ceux affichés à l'appelant, du plus parlant au moins parlant.
  for (const point of pointsAudit(site)) faits.push({ texte: `Problème vu, ${point.titre} : ${point.aDire}`, source: analyse });
  if (site.cms) faits.push({ texte: `Site fait avec ${site.cms}`, source: analyse });
  if (site.agence) faits.push({ texte: `Site réalisé par : ${site.agence.nom}`, source: `${analyse} (pied de page)` });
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
  "« des titres ». Legend Web ne refait pas les sites et n'en crée pas : ne propose jamais de refonte. " +
  "L'audit du site est déjà fait : l'appelant l'a sous les yeux. Il dit qu'on a regardé le site de l'entreprise, puis donne 2 ou 3 problèmes vus, " +
  "choisis parmi les faits « Problème vu », les plus parlants pour ce métier. S'il n'y a aucun « Problème vu », n'en annonce aucun et ne dis pas qu'on a fait un audit : pars d'une question. " +
  "L'appelant montre le problème, jamais la solution : n'explique pas comment corriger. L'appelant ne vend pas et ne conseille pas : " +
  "n'écris jamais de prix, de forfait, de remise ni de durée d'engagement. Si le prospect demande le prix, l'appelant répond que les prix sont affichés sur legendweb.fr. " +
  "L'appel vise une seule chose : savoir si ça intéresse l'entreprise qu'un responsable de Legend Web la rappelle pour lui expliquer (sans site : un échange sur " +
  "sa présence en ligne). Ne demande jamais au prospect de lancer un audit lui-même et ne dis pas qu'il va recevoir un rapport. " +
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
      description: "2 ou 3 problèmes vus pendant l'audit, tirés des faits « Problème vu », en mots simples à dire au téléphone. Vide s'il n'y en a pas",
      items: {
        type: "object",
        properties: { texte: { type: "string" }, source: { type: "string" } },
        required: ["texte", "source"],
        additionalProperties: false,
      },
    },
    question: { type: "string", description: "Une question d'ouverture qui fait parler le prospect" },
    objectif: { type: "string", description: "La phrase pour proposer qu'un responsable rappelle et explique, avec un moment précis" },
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
