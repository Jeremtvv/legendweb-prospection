// Présence du site dans Google et les autres moteurs.
// Pour l'instant : rien n'est indexé. Au lancement, passer ACCUEIL_INDEXABLE à true :
// seules les pages de PAGES_INDEXABLES s'ouvrent, tout le reste demeure en noindex.

export const ACCUEIL_INDEXABLE: boolean = false;
export const PAGES_INDEXABLES = ["/", "/postuler"];

// Balise robots des pages de PAGES_INDEXABLES (les autres héritent du noindex de app/layout.tsx).
export const ROBOTS_PAGE_PUBLIQUE = { index: ACCUEIL_INDEXABLE, follow: ACCUEIL_INDEXABLE };
