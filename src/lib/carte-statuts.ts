// Les statuts d'un prospect regroupés pour la carte, avec une couleur chacun.
export type Groupe = "a_appeler" | "en_cours" | "clients" | "ecartes";

export const GROUPES: Record<Groupe, { libelle: string; couleur: string }> = {
  a_appeler: { libelle: "À appeler", couleur: "#94a3b8" },
  en_cours: { libelle: "Contactés, en cours", couleur: "#f59e0b" },
  clients: { libelle: "Clients", couleur: "#10b981" },
  ecartes: { libelle: "Refus, hors cible, perdus", couleur: "#f43f5e" },
};

export function groupe(statut: string): Groupe {
  if (statut === "a_appeler") return "a_appeler";
  if (statut === "client" || statut === "conclu") return "clients";
  if (["refus", "hors_cible", "ne_plus_contacter", "perdu"].includes(statut)) return "ecartes";
  return "en_cours";
}

// Données envoyées à la carte (petites, déjà regroupées côté serveur).
export type PointEntreprise = {
  id: string;
  nom: string;
  metier: string;
  statut: string;
  lat: number;
  lng: number;
  commune: string; // code INSEE
};

export type ZoneCommune = {
  code: string;
  nom: string;
  departement: string;
  centre: [number, number]; // [lat, lng]
  contour: GeoJSON.Geometry | null;
  recherches: { metier: string; trouves: number; le: string; rayon: number }[];
};

export type ZoneDepartement = {
  code: string;
  nom: string;
  contour: GeoJSON.Geometry | null;
};
