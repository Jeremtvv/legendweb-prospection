// Attend une réponse de Supabase, mais pas plus de `ms` : au-delà, rend null.
// En formule gratuite la base se met en veille, et le client Supabase réessaie alors
// pendant 30 secondes : sans cette limite, tout le site attend avec lui.
export async function avecDelai<T>(promesse: PromiseLike<T>, ms: number): Promise<T | null> {
  let minuteur: ReturnType<typeof setTimeout> | undefined;
  const limite = new Promise<null>((resolve) => {
    minuteur = setTimeout(() => resolve(null), ms);
  });
  try {
    return await Promise.race([promesse, limite]);
  } finally {
    clearTimeout(minuteur);
  }
}

// Les pages publiques s'affichent vite, quitte à montrer la version visiteur.
export const DELAI_PUBLIC = 1500;
// Les pages de l'outil ont besoin de la base : on lui laisse plus de temps.
export const DELAI_OUTIL = 8000;
