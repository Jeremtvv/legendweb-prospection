// Vérifie que le site sait joindre le projet Supabase.

import { supabaseEnv } from "@/lib/env";

export type SupabaseCheck = { ok: true } | { ok: false; reason: string };

export async function checkSupabase(): Promise<SupabaseCheck> {
  const { url, key } = supabaseEnv();

  const missing = [
    !url && "NEXT_PUBLIC_SUPABASE_URL",
    !key && "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
  ].filter(Boolean);
  if (missing.length > 0) {
    return { ok: false, reason: `Variable absente : ${missing.join(", ")}.` };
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
