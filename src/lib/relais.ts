// Passage de relais appelant → admins : les étapes, dans l'ordre.
export type Relais = {
  id: string;
  prospect_id: string;
  appelant_email: string;
  chaleur: "chaud" | "a_negocier";
  pourquoi: string;
  resume: string;
  convenu: string;
  creneau: string | null;
  etape: "a_conclure" | "conclu" | "signe" | "perdu";
  contrat_id: string | null;
  cree_le: string;
  maj_le: string;
  prospects?: { nom: string | null; telephone: string | null; ville: string | null; metier: string | null } | null;
};

export const ETAPES: { cle: string; libelle: string }[] = [
  { cle: "appele", libelle: "Appelé" },
  { cle: "a_conclure", libelle: "Transmis, à conclure" },
  { cle: "conclu", libelle: "Conclu" },
  { cle: "signe", libelle: "Signé" },
];

export const CHALEURS: Record<Relais["chaleur"], string> = { chaud: "Prospect chaud", a_negocier: "À convaincre" };

// Les mêmes étapes, en un mot, pour la ligne à quatre points.
export const ETAPES_COURTES = ["Appelé", "Transmis", "D'accord", "Signé"];
export const rangRelais = (etape: Relais["etape"]) => ({ a_conclure: 1, conclu: 2, signe: 3, perdu: 1 })[etape];
