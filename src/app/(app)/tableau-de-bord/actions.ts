"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

// Renvoie un message en cas d'erreur, rien si c'est enregistré. 0 enlève l'objectif.
export async function fixerObjectif(formData: FormData): Promise<string | null> {
  const n = Math.round(Number(formData.get("appels")));
  if (!(n >= 0 && n <= 1000)) return "Choisis un nombre entre 1 et 1000.";
  const supabase = await createClient();
  const { error } = await supabase.rpc("fixer_objectif", { appels_: n });
  if (error) return "L'objectif n'a pas pu être enregistré. Réessaie.";
  revalidatePath("/tableau-de-bord");
  return null;
}

export async function cocherDemarrage(formData: FormData) {
  const supabase = await createClient();
  await supabase.rpc("cocher_demarrage", { cle_: String(formData.get("cle") ?? ""), fait_: true });
  revalidatePath("/tableau-de-bord");
}
