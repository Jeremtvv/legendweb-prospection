"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export type EtatAjout = { statut: "vide" } | { statut: "ok"; email: string } | { statut: "erreur"; message: string };

// Ajoute un appelant. La table « equipe » n'accepte que les admins (RLS).
export async function ajouterMembre(_etat: EtatAjout, formData: FormData): Promise<EtatAjout> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const nom = String(formData.get("nom") ?? "").trim();
  const zone = String(formData.get("zone") ?? "").trim() || null;
  const role = formData.get("role") === "admin" ? "admin" : "appelant";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { statut: "erreur", message: "Adresse email invalide." };
  if (!nom) return { statut: "erreur", message: "Indique son prénom." };

  const supabase = await createClient();
  const { error } = await supabase.from("equipe").insert({ email, nom, zone, role });
  if (error) {
    return {
      statut: "erreur",
      message: error.code === "23505" ? "Cette adresse fait déjà partie de l'équipe." : `Ajout impossible : ${error.message}`,
    };
  }
  revalidatePath("/equipe");
  return { statut: "ok", email };
}

export async function modifierMembre(formData: FormData) {
  const email = String(formData.get("email") ?? "");
  const valeurs: Record<string, unknown> = {};
  if (formData.has("zone")) valeurs.zone = String(formData.get("zone")).trim() || null;
  if (formData.has("actif")) valeurs.actif = formData.get("actif") === "true";
  const supabase = await createClient();
  await supabase.from("equipe").update(valeurs).eq("email", email);
  revalidatePath("/equipe");
}
