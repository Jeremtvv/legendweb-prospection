import { cache } from "react";
import { createClient } from "@/lib/supabase/server";

export type Profil = {
  email: string;
  nom: string;
  role: "admin" | "appelant";
  zone: string | null;
};

// La ligne « equipe » de la personne connectée (lue une fois par requête).
export const monProfil = cache(async (): Promise<Profil | null> => {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  const email = ((auth?.claims?.email as string | undefined) ?? "").toLowerCase();
  if (!email) return null;
  const { data } = await supabase.from("equipe").select("email, nom, role, zone").eq("email", email).maybeSingle();
  return (data as Profil | null) ?? null;
});

