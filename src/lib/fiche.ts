import { nomPropre } from "@/lib/recherches";

// Données du registre gardées sur chaque prospect (donnees.registre, écrites par le worker).
export type Dirigeant = { nom?: string; prenoms?: string; denomination?: string; qualite?: string };
export type Registre = {
  source?: string;
  date?: string;
  nom_complet?: string;
  enseignes?: string[];
  nature_juridique?: string;
  date_creation?: string;
  tranche_effectif_salarie?: string;
  annee_tranche_effectif_salarie?: string;
  categorie_entreprise?: string;
  activite_principale?: string;
  nombre_etablissements_ouverts?: number;
  est_siege?: boolean;
  dirigeants?: Dirigeant[];
  finances?: { annee?: string; ca?: number | null; resultat_net?: number | null } | null;
  est_entrepreneur_individuel?: boolean;
  est_rge?: boolean;
};

// Valeur saisie à la main, avec sa source, son auteur et sa date.
export type Saisie = { valeur: string; source: string; par?: string; date: string };

// Formes juridiques les plus courantes (nomenclature INSEE des catégories juridiques).
const FORMES: Record<string, string> = {
  "1000": "Entrepreneur individuel",
  "5202": "Société en nom collectif (SNC)",
  "5485": "Société d'exercice libéral à responsabilité limitée (SELARL)",
  "5498": "SARL unipersonnelle (EURL)",
  "5499": "SARL",
  "5599": "SA à conseil d'administration",
  "5710": "SAS",
  "5720": "SAS unipersonnelle (SASU)",
  "5785": "Société d'exercice libéral par actions simplifiée (SELAS)",
  "6540": "Société civile immobilière (SCI)",
  "9220": "Association déclarée",
};

export function libelleForme(code: string | null | undefined) {
  if (!code) return undefined;
  return FORMES[code] ?? `Catégorie juridique ${code}`;
}

const CATEGORIES: Record<string, string> = {
  PME: "PME",
  ETI: "Entreprise de taille intermédiaire",
  GE: "Grande entreprise",
};

export function libelleCategorie(code: string | null | undefined) {
  return code ? (CATEGORIES[code] ?? code) : undefined;
}

export function euros(n: number | null | undefined) {
  if (n === null || n === undefined) return undefined;
  return n.toLocaleString("fr-FR", { style: "currency", currency: "EUR", maximumFractionDigits: 0 });
}

// « 2008-03-14 » → « 14/03/2008 ».
export function dateJour(iso: string | null | undefined) {
  if (!iso) return undefined;
  const [a, m, j] = iso.slice(0, 10).split("-");
  return j && m && a ? `${j}/${m}/${a}` : iso;
}

// « 0123456789 » → « 01 23 45 67 89 ».
export function telephoneLisible(t: string | null | undefined) {
  if (!t) return "";
  return /^0\d{9}$/.test(t) ? t.replace(/(\d{2})(?=\d)/g, "$1 ") : t;
}

// Adresse cliquable d'un site saisi sans « https:// ».
export function urlSite(site: string) {
  return /^https?:\/\//i.test(site) ? site : `https://${site}`;
}

// Résultat de l'analyse du site (donnees.site, écrit par le worker à l'étape 8).
export type AnalyseSite = {
  date?: string;
  url?: string;
  erreur?: string;
  https?: boolean;
  redirige_vers_https?: boolean | null;
  mobile?: boolean;
  cms?: string | null;
  titre?: string | null;
  description?: string | null;
  donnees_structurees?: string[];
  robots_ia_bloques?: string[];
  dernier_contenu?: string | null;
  annee_copyright?: string | null;
  emails?: string[];
  telephones?: string[];
  agence?: { nom: string; lien: string | null; url?: string };
  reseaux?: Record<string, string>;
  pages_lues?: string[];
  vitesse?: { score_mobile?: number | null; lcp?: string; cls?: string; erreur?: string };
};

// « sur le site de l'entreprise », « saisi à la main »… : pour répondre à « comment avez-vous eu mon numéro ? ».
export function sourceNumero(
  telephone: string | null | undefined,
  donnees: { saisie?: { telephone?: Saisie }; sources?: { telephone?: Saisie } },
) {
  if (!telephone) return null;
  const s = donnees.saisie?.telephone ?? (donnees.sources?.telephone?.valeur === telephone ? donnees.sources.telephone : undefined);
  return s ? `${s.source}${s.par ? ` par ${s.par.split("@")[0]}` : ""}, le ${dateJour(s.date.slice(0, 10))}` : null;
}

// La personne à demander au téléphone : le premier dirigeant connu, en « Prénom Nom ».
export function personneADemander(reg: Registre | null | undefined): string | null {
  for (const d of reg?.dirigeants ?? []) {
    const nom = [d.prenoms?.split(/[\s,]+/)[0], d.nom].filter(Boolean).join(" ") || d.denomination;
    if (nom) return nomPropre(nom);
  }
  return null;
}
