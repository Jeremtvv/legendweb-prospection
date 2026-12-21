import { NAF } from "@/lib/naf";
import { TAILLES } from "@/lib/metiers";

export const STATUTS_RECHERCHE: Record<string, string> = {
  en_attente: "En attente",
  en_cours: "En cours",
  terminee: "Terminée",
  echouee: "Échouée",
};

// Une recherche dans ces états avance encore : la page se met à jour toute seule.
export function rechercheActive(statut: string) {
  return statut === "en_attente" || statut === "en_cours";
}

// Tranches d'effectif salarié de l'INSEE.
const TRANCHES: Record<string, string> = {
  NN: "Pas de salarié déclaré",
  "00": "0 salarié",
  "01": "1 ou 2 salariés",
  "02": "3 à 5 salariés",
  "03": "6 à 9 salariés",
  "11": "10 à 19 salariés",
  "12": "20 à 49 salariés",
  "21": "50 à 99 salariés",
  "22": "100 à 199 salariés",
  "31": "200 à 249 salariés",
  "32": "250 à 499 salariés",
  "41": "500 à 999 salariés",
  "42": "1 000 à 1 999 salariés",
  "51": "2 000 à 4 999 salariés",
  "52": "5 000 à 9 999 salariés",
  "53": "10 000 salariés et plus",
};

export function libelleTranche(code: string | null | undefined) {
  return TRANCHES[code ?? "NN"] ?? "Non renseigné";
}

export function libelleTaille(id: string) {
  return TAILLES.find((t) => t.id === id)?.nom ?? id;
}

const LIBELLES_NAF = new Map(NAF);

export function libelleNaf(code: string | null | undefined) {
  return code ? LIBELLES_NAF.get(code) : undefined;
}

export function dateCourte(iso: string) {
  return new Intl.DateTimeFormat("fr-FR", {
    dateStyle: "short",
    timeStyle: "short",
    timeZone: "Europe/Paris",
  }).format(new Date(iso));
}

// « KARINE MICHELE » → « Karine Michele ».
export function nomPropre(texte: string | null | undefined) {
  return (texte ?? "")
    .toLocaleLowerCase("fr-FR")
    .replace(/(^|[\s'-])(\p{L})/gu, (_, sep: string, l: string) => sep + l.toLocaleUpperCase("fr-FR"));
}

// Bilan d'une recherche (vue bilan_recherches) : où en sont les appels de ses entreprises.
export type Bilan = {
  recherche_id: string;
  total: number;
  appelees: number;
  a_rappeler: number;
  terminees: number;
};

// Zone épuisée : toutes les entreprises trouvées ont un statut final (client, refus, hors cible,
// ne plus contacter).
export function zoneEpuisee(b: Bilan | undefined) {
  return !!b && b.total > 0 && b.terminees === b.total;
}

// Paris, Lyon et Marseille : les entreprises portent le code de leur arrondissement.
const ARRONDISSEMENTS: Record<string, string[]> = {
  "75056": Array.from({ length: 20 }, (_, i) => `751${String(i + 1).padStart(2, "0")}`),
  "69123": Array.from({ length: 9 }, (_, i) => `6938${i + 1}`),
  "13055": Array.from({ length: 16 }, (_, i) => `132${String(i + 1).padStart(2, "0")}`),
};

export function codesCommune(code: string) {
  return ARRONDISSEMENTS[code] ?? [code];
}

// Au-delà de ce délai sans signal, le worker est considéré comme arrêté.
const VIVANT_MS = 90_000;

export function workerEnMarche(vuLe: string | null | undefined) {
  return !!vuLe && Date.now() - new Date(vuLe).getTime() < VIVANT_MS;
}

// Statuts d'un prospect, dans l'ordre du parcours d'appel.
export const STATUTS_PROSPECT: Record<string, string> = {
  a_appeler: "À appeler",
  pas_de_reponse: "Pas de réponse",
  a_rappeler: "À rappeler",
  interesse: "Intéressé",
  audit_envoye: "Lien d'audit envoyé",
  rendez_vous: "Rendez-vous",
  a_conclure: "Transmis, à conclure",
  conclu: "Conclu",
  client: "Signé (client)",
  perdu: "Perdu",
  refus: "Refus",
  hors_cible: "Hors cible",
  ne_plus_contacter: "Ne plus contacter",
};

// Les prospects qui ont dit oui à quelque chose : toujours une prochaine date, jamais oubliés.
export const STATUTS_CHAUDS = ["interesse", "audit_envoye", "rendez_vous"];

// Réservée à quelqu'un en ce moment ? (15 jours, prolongés à chaque appel noté)
export function estSuivie(p: { reserve_a?: string | null; reserve_jusqu_au?: string | null }) {
  return !!p.reserve_a && !!p.reserve_jusqu_au && new Date(p.reserve_jusqu_au).getTime() > Date.now();
}

export function ilYaMoinsDe(iso: string, minutes: number) {
  return Date.now() - new Date(iso).getTime() < minutes * 60_000;
}

export function joursDepuis(iso: string) {
  return Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000);
}
