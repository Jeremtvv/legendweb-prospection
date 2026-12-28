// Une session ouverte par le lien reçu par email (première connexion ou mot de passe oublié) ne sert qu'à
// choisir son mot de passe. Supabase note dans le jeton signé comment la session a été ouverte (« amr ») :
// tant que le mot de passe n'y figure pas, le proxy n'ouvre que /mot-de-passe.
export const PAGE_MOT_DE_PASSE = "/mot-de-passe";

export function motDePasseAChoisir(claims: { amr?: unknown } | null | undefined): boolean {
  if (!claims) return false;
  const amr = Array.isArray(claims.amr) ? claims.amr : [];
  return !amr.some((a) => (typeof a === "string" ? a : a?.method) === "password");
}
