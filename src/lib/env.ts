// Lecture des variables d'environnement. Aucune valeur n'est écrite dans le code.

function firstEnv(names: string[]): string | undefined {
  for (const name of names) {
    const value = process.env[name]?.trim();
    if (value) return value;
  }
  return undefined;
}

// Adresse et clé publique du projet Supabase. Noms acceptés : ceux de
// .env.example, puis ceux que crée l'intégration Supabase de Vercel.
export function supabaseEnv(): { url?: string; key?: string } {
  return {
    url: firstEnv(["NEXT_PUBLIC_SUPABASE_URL", "SUPABASE_URL"])?.replace(/\/+$/, ""),
    key: firstEnv([
      "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
      "NEXT_PUBLIC_SUPABASE_ANON_KEY",
      "SUPABASE_PUBLISHABLE_KEY",
      "SUPABASE_ANON_KEY",
    ]),
  };
}

export function requireSupabaseEnv(): { url: string; key: string } {
  const { url, key } = supabaseEnv();
  if (!url || !key) {
    throw new Error(
      "Variables Supabase absentes : NEXT_PUBLIC_SUPABASE_URL et NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY.",
    );
  }
  return { url, key };
}

// Les seules adresses qui peuvent se connecter (variable EMAILS_AUTORISES,
// séparées par des virgules). Liste vide = personne n'entre.
export function emailsAutorises(): string[] {
  return (process.env.EMAILS_AUTORISES ?? "")
    .split(/[,;\s]+/)
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

export function estAutorise(email: string | null | undefined): boolean {
  if (!email) return false;
  return emailsAutorises().includes(email.trim().toLowerCase());
}
