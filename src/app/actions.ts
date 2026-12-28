"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { VISITE } from "@/lib/visite";

export async function seDeconnecter() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  // La personne suivante sur cet appareil est une nouvelle connexion.
  (await cookies()).delete(VISITE.nom);
  revalidatePath("/", "layout");
  redirect("/");
}
