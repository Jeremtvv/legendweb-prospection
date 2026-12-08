// Vérifie que le site sait joindre le projet Supabase.
// Lit l'adresse et la clé publique dans les variables d'environnement
// (jamais dans le code) et interroge le service de connexion de Supabase.

export type SupabaseCheck =
  | { ok: true }
  | { ok: false; reason: string };

export async function checkSupabase(): Promise<SupabaseCheck> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (!url || !key) {
    return {
      ok: false,
      reason: "Variables d'environnement Supabase absentes.",
    };
  }

  try {
    const res = await fetch(`${url}/auth/v1/health`, {
      headers: { apikey: key },
      cache: "no-store",
    });
    if (res.ok) return { ok: true };
    return { ok: false, reason: `Supabase répond avec l'erreur ${res.status}.` };
  } catch {
    return { ok: false, reason: "Supabase injoignable." };
  }
}
