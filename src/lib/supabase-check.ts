// Vérifie que le site sait joindre le projet Supabase.
// Lit l'adresse et la clé publique dans les variables d'environnement
// (jamais dans le code) et interroge le service de connexion de Supabase.

export type SupabaseCheck =
  | { ok: true }
  | { ok: false; reason: string };

// Noms acceptés : ceux de .env.example, puis ceux que crée l'intégration
// Supabase de Vercel.
function firstEnv(names: string[]): string | undefined {
  for (const name of names) {
    const value = process.env[name]?.trim();
    if (value) return value;
  }
  return undefined;
}

export async function checkSupabase(): Promise<SupabaseCheck> {
  const url = firstEnv([
    "NEXT_PUBLIC_SUPABASE_URL",
    "SUPABASE_URL",
  ])?.replace(/\/+$/, "");
  const key = firstEnv([
    "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
    "NEXT_PUBLIC_SUPABASE_ANON_KEY",
    "SUPABASE_PUBLISHABLE_KEY",
    "SUPABASE_ANON_KEY",
  ]);

  const missing = [
    !url && "NEXT_PUBLIC_SUPABASE_URL",
    !key && "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
  ].filter(Boolean);
  if (missing.length > 0) {
    return {
      ok: false,
      reason: `Variable absente : ${missing.join(", ")}.`,
    };
  }

  try {
    const res = await fetch(`${url}/auth/v1/health`, {
      headers: { apikey: key! },
      cache: "no-store",
    });
    if (res.ok) return { ok: true };
    return {
      ok: false,
      reason: `Supabase répond avec l'erreur ${res.status} (clé ou adresse incorrecte ?).`,
    };
  } catch {
    return { ok: false, reason: `Supabase injoignable à l'adresse ${url}.` };
  }
}
