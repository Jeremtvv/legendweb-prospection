import { NAF } from "@/lib/naf";
import { TAILLES } from "@/lib/metiers";

export const STATUTS_RECHERCHE: Record<string, string> = {
  en_attente: "En attente du worker",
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

// Au-delà de ce délai sans signal, le worker est considéré comme arrêté.
const VIVANT_MS = 90_000;

export function workerEnMarche(vuLe: string | null | undefined) {
  return !!vuLe && Date.now() - new Date(vuLe).getTime() < VIVANT_MS;
}
