import type { AnalyseSite } from "@/lib/fiche";
import { STATUTS_CHAUDS, STATUTS_PROSPECT, dateCourte } from "@/lib/recherches";

// Une ligne de la vue liste_du_jour.
export type LigneDuJour = {
  id: string;
  nom: string;
  metier: string | null;
  ville: string | null;
  code_postal: string | null;
  telephone: string;
  statut: string;
  prochain_appel: string | null;
  essais_sans_reponse: number;
  cree_le: string;
  rang: number;
  domaine: string | null;
  site: AnalyseSite | null;
};

export const COLONNES_DU_JOUR =
  "id, nom, metier, ville, code_postal, telephone, statut, prochain_appel, essais_sans_reponse, cree_le, rang, domaine, site";

// Pourquoi ce prospect est dans la liste du jour.
export function motif(l: Pick<LigneDuJour, "statut" | "prochain_appel" | "essais_sans_reponse">) {
  if (l.statut === "a_rappeler") {
    return l.prochain_appel ? `Rappel promis (${dateCourte(l.prochain_appel)})` : "Rappel promis";
  }
  if (STATUTS_CHAUDS.includes(l.statut)) return `${STATUTS_PROSPECT[l.statut]}, à recontacter`;
  if (l.statut === "pas_de_reponse") {
    if (l.essais_sans_reponse >= 3) return "Dernier essai, deux mois après";
    const n = l.essais_sans_reponse + 1;
    return `Nouvel essai (${n === 1 ? "1er" : `${n}e`} appel sur 3)`;
  }
  return "Premier appel";
}

// Ids sautés pendant le mode appel, gardés dans l'adresse : « ?passe=id1,id2 ».
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function lirePasses(valeur: string | string[] | undefined): string[] {
  const v = Array.isArray(valeur) ? valeur[0] : valeur;
  return (v ?? "").split(",").filter((id) => UUID.test(id)).slice(-200);
}

// chaud : avant le prospect suivant, proposer de transmettre celui qu'on vient d'appeler.
export function lienModeAppel(passes: string[], dernier?: string, chaud = false) {
  const p = new URLSearchParams();
  if (passes.length) p.set("passe", passes.join(","));
  if (dernier) p.set("dernier", dernier);
  if (chaud) p.set("chaud", "1");
  const s = p.toString();
  return s ? `/appels/mode?${s}` : "/appels/mode";
}
