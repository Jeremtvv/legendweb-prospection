// Les pages ouvertes à tous. Toutes les autres demandent d'être membre (vérifié par src/lib/supabase/proxy.ts).
const PAGES_PUBLIQUES = ["/login", "/auth/", "/postuler", "/api/reveil", "/mentions-legales", "/confidentialite"];

export function pagePublique(chemin: string) {
  return chemin === "/" || PAGES_PUBLIQUES.some((p) => chemin.startsWith(p));
}

// La barre du haut reste en place d'une page à l'autre : elle peut dater d'avant la connexion ou la déconnexion.
// Barre de visiteur sur une page de l'outil, ou menu de l'outil sur la page de connexion : elle est à relire.
export function barrePerimee(chemin: string, membre: boolean) {
  return membre ? chemin === "/login" : !pagePublique(chemin);
}
