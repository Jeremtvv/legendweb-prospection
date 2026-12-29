import type { NomIcone } from "@/components/icones";
import type { Profil } from "@/lib/profil";

// Les entrées du menu, par rôle. « pages » : les pages qui allument l'entrée.
export type Entree = { href: string; label: string; icone: NomIcone; pages: string[]; badge?: "rappels" | "candidatures" | "missions" };

const TROUVER = ["/recherches", "/prospects", "/carte", "/liste-partagee", "/selection"];

export const MENU_APPELANT: Entree[] = [
  { href: "/tableau-de-bord", label: "Aujourd'hui", icone: "accueil", pages: ["/tableau-de-bord"] },
  { href: "/appels/mode", label: "Appeler", icone: "telephone", pages: ["/appels"] },
  { href: "/a-rappeler", label: "Rappels", icone: "horloge", pages: ["/a-rappeler", "/a-conclure"], badge: "rappels" },
  { href: "/recherches", label: "Trouver", icone: "loupe", pages: TROUVER },
  { href: "/gains", label: "Cagnotte", icone: "euro", pages: ["/gains"] },
];

// Le stagiaire prospecte aussi, mais ses missions passent d'abord. Rien sur l'argent.
export const MENU_STAGIAIRE: Entree[] = [
  MENU_APPELANT[0],
  { href: "/missions", label: "Missions", icone: "mission", pages: ["/missions"], badge: "missions" },
  ...MENU_APPELANT.slice(1, 4),
];

export const MENU_ADMIN: Entree[] = [
  { href: "/tableau-de-bord", label: "Aujourd'hui", icone: "accueil", pages: ["/tableau-de-bord"] },
  { href: "/a-conclure", label: "À conclure", icone: "poignee", pages: ["/a-conclure", "/clients"] },
  { href: "/recherches", label: "Trouver", icone: "loupe", pages: TROUVER },
  { href: "/emails", label: "Emails", icone: "email", pages: ["/emails"] },
  { href: "/equipe", label: "Équipe", icone: "equipe", pages: ["/equipe"], badge: "candidatures" },
  { href: "/argent", label: "Argent", icone: "euro", pages: ["/argent"] },
];

// Les autres pages, rangées derrière la lettre en haut à droite.
export const AUTRES_APPELANT: { href: string; label: string }[] = [
  { href: "/appels", label: "Ma liste d'appels" },
  { href: "/a-conclure", label: "Mes transmis" },
  { href: "/prospects", label: "Toutes mes entreprises" },
  { href: "/guides", label: "Guides pour bien appeler" },
];

export const AUTRES_ADMIN: { href: string; label: string }[] = [
  { href: "/missions", label: "Missions des stagiaires" },
  { href: "/appels", label: "Appeler moi-même" },
  { href: "/a-rappeler", label: "Mes rappels" },
  { href: "/clients", label: "Clients signés" },
  { href: "/guides", label: "Guides" },
  { href: "/etat", label: "État du système" },
];

// Tout ce que montre le menu, selon le rôle.
export const MENUS: Record<Profil["role"], { menu: Entree[]; autres: { href: string; label: string }[]; titre: string }> = {
  admin: { menu: MENU_ADMIN, autres: AUTRES_ADMIN, titre: "Responsable" },
  appelant: { menu: MENU_APPELANT, autres: AUTRES_APPELANT, titre: "Appelant" },
  stagiaire: { menu: MENU_STAGIAIRE, autres: AUTRES_APPELANT, titre: "Stagiaire" },
};

// Les pages de « Trouver », en onglets en haut de chacune.
export const ONGLETS_TROUVER: { href: string; label: string; admin?: boolean; appelant?: boolean }[] = [
  { href: "/recherches", label: "Chercher" },
  { href: "/liste-partagee", label: "Repérées pour toi", appelant: true },
  { href: "/selection", label: "Notre sélection", admin: true },
  { href: "/liste-partagee", label: "Liste partagée", admin: true },
  { href: "/prospects", label: "Toutes les entreprises" },
  { href: "/carte", label: "Carte" },
];

export function surLaPage(chemin: string, pages: string[]) {
  return pages.some((p) => chemin === p || chemin.startsWith(`${p}/`));
}
