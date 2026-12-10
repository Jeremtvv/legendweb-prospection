"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export async function lancerTacheTest(): Promise<{ erreur?: string }> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("lancer_tache_test");
  if (error) return { erreur: error.message };
  revalidatePath("/etat");
  return {};
}
