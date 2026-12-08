// Catalogue des métiers proposés dans « Nouvelle recherche », rangés par familles (niches).
// Chaque métier porte ses codes NAF (rév. 2), qui serviront à interroger l'API Recherche
// d'entreprises à l'étape 4. Liste à compléter librement : ajouter une ligne suffit.
// Tout autre métier se trouve dans la nomenclature NAF complète (src/lib/naf.ts).

import { NAF } from "./naf";

export type Metier = { id: string; nom: string; naf: string[] };
export type Niche = { id: string; nom: string; metiers: Metier[] };

export const NICHES: Niche[] = [
  {
    id: "batiment",
    nom: "Artisans du bâtiment",
    metiers: [
      { id: "plombier", nom: "Plombier, chauffagiste", naf: ["43.22A", "43.22B"] },
      { id: "electricien", nom: "Électricien", naf: ["43.21A"] },
      { id: "serrurier", nom: "Serrurier, métallier", naf: ["43.32B"] },
      { id: "menuisier", nom: "Menuisier", naf: ["43.32A"] },
      { id: "peintre", nom: "Peintre en bâtiment", naf: ["43.34Z"] },
      { id: "platrier", nom: "Plâtrier, plaquiste", naf: ["43.31Z"] },
      { id: "carreleur", nom: "Carreleur, solier", naf: ["43.33Z"] },
      { id: "macon", nom: "Maçon", naf: ["43.99C"] },
      { id: "couvreur", nom: "Couvreur", naf: ["43.91B"] },
      { id: "charpentier", nom: "Charpentier", naf: ["43.91A"] },
      { id: "terrassier", nom: "Terrassier", naf: ["43.12A"] },
      { id: "cuisiniste", nom: "Cuisiniste", naf: ["47.59A"] },
      { id: "paysagiste", nom: "Paysagiste", naf: ["81.30Z"] },
    ],
  },
  {
    id: "services",
    nom: "Services et commerces de proximité",
    metiers: [
      { id: "retouche", nom: "Retouche, cordonnerie, réparation", naf: ["95.29Z", "95.23Z"] },
      { id: "garage", nom: "Garage automobile", naf: ["45.20A"] },
      { id: "nettoyage", nom: "Entreprise de nettoyage", naf: ["81.21Z"] },
      { id: "demenageur", nom: "Déménageur", naf: ["49.42Z"] },
      { id: "coiffeur", nom: "Coiffeur", naf: ["96.02A"] },
      { id: "estheticienne", nom: "Institut de beauté", naf: ["96.02B"] },
      { id: "restaurant", nom: "Restaurant", naf: ["56.10A"] },
      { id: "boulangerie", nom: "Boulangerie, pâtisserie", naf: ["10.71C"] },
      { id: "fleuriste", nom: "Fleuriste", naf: ["47.76Z"] },
      { id: "auto-ecole", nom: "Auto-école", naf: ["85.53Z"] },
      { id: "immobilier", nom: "Agence immobilière", naf: ["68.31Z"] },
      { id: "hotel", nom: "Hôtel", naf: ["55.10Z"] },
    ],
  },
  {
    id: "juridique",
    nom: "Juridique, chiffre et conseil",
    metiers: [
      { id: "avocat", nom: "Avocat, notaire, huissier", naf: ["69.10Z"] },
      { id: "comptable", nom: "Expert-comptable", naf: ["69.20Z"] },
      { id: "conseil", nom: "Conseil en gestion", naf: ["70.22Z"] },
      { id: "architecte", nom: "Architecte", naf: ["71.11Z"] },
    ],
  },
  {
    id: "sante",
    nom: "Santé",
    metiers: [
      { id: "medecin", nom: "Médecin généraliste", naf: ["86.21Z"] },
      { id: "dentiste", nom: "Dentiste", naf: ["86.23Z"] },
      { id: "kine", nom: "Kinésithérapeute, podologue", naf: ["86.90E"] },
      { id: "veterinaire", nom: "Vétérinaire", naf: ["75.00Z"] },
      { id: "opticien", nom: "Opticien", naf: ["47.78A"] },
      { id: "pharmacie", nom: "Pharmacie", naf: ["47.73Z"] },
    ],
  },
  {
    id: "agences",
    nom: "Agences et numérique",
    metiers: [
      { id: "agence-web", nom: "Agence web, développement", naf: ["62.01Z"] },
      { id: "agence-pub", nom: "Agence de publicité", naf: ["73.11Z"] },
      { id: "agence-com", nom: "Conseil en communication", naf: ["70.21Z"] },
    ],
  },
  {
    id: "finance",
    nom: "Banque et assurance",
    metiers: [
      { id: "banque", nom: "Banque", naf: ["64.19Z"] },
      { id: "assurance", nom: "Agent, courtier d'assurance", naf: ["66.22Z"] },
    ],
  },
];

const PAR_ID = new Map(
  NICHES.flatMap((n) => n.metiers.map((m) => [m.id, { ...m, niche: n.nom }] as const)),
);
const NAF_PAR_CODE = new Map(NAF);

// Un métier du catalogue (« plombier »), n'importe quel code de la nomenclature (« naf:95.29Z »)
// ou un métier libre tapé à la main (« libre:retoucheuse »), sans code NAF : il sera cherché
// par mots-clés (étape 4, puis Google Maps avec DataForSEO à l'étape 14).
export function trouverMetier(id: string): (Metier & { niche: string }) | undefined {
  if (id.startsWith("libre:")) {
    const nom = nettoyerMetierLibre(id.slice(6));
    return nom ? { id, nom, naf: [], niche: "Métier libre" } : undefined;
  }
  if (id.startsWith("naf:")) {
    const code = id.slice(4);
    const libelle = NAF_PAR_CODE.get(code);
    return libelle ? { id, nom: libelle, naf: [code], niche: "Nomenclature NAF" } : undefined;
  }
  return PAR_ID.get(id);
}

export const RAYONS_KM = [0, 5, 10, 20, 30] as const;

export const TAILLES = [
  { id: "toutes", nom: "Toutes tailles" },
  { id: "tpe", nom: "TPE (0 à 9 salariés)" },
  { id: "pme", nom: "PME (10 à 249 salariés)" },
  { id: "grande", nom: "Grandes (250 salariés et plus)" },
] as const;

export function nettoyerMetierLibre(texte: string): string {
  return texte.replace(/\s+/g, " ").trim().slice(0, 80);
}
