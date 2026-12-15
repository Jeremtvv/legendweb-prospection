"use server";

import { revalidatePath } from "next/cache";
import { prevenirAppelant, prevenirResponsables } from "@/lib/notifications";
import { monProfil } from "@/lib/profil";
import { createClient } from "@/lib/supabase/server";

export type EtatMessage = { statut: "vide" } | { statut: "ok"; n: number } | { statut: "erreur"; message: string };

// Un message dans le fil d'un appelant (écrit par lui, ou par un admin).
export async function envoyerMessage(appelant: string, e: EtatMessage, formData: FormData): Promise<EtatMessage> {
  const texte = String(formData.get("texte") ?? "").trim().slice(0, 4000);
  if (!texte) return { statut: "erreur", message: "Écris ton message." };
  const prospect = String(formData.get("prospect") ?? "") || null;
  const profil = await monProfil();
  if (!profil) return { statut: "erreur", message: "Accès refusé." };
  const admin = profil.role === "admin";
  const supabase = await createClient();
  const { error } = await supabase.from("messages").insert({
    appelant_email: admin ? appelant.toLowerCase() : profil.email.toLowerCase(),
    auteur_email: profil.email.toLowerCase(),
    de_admin: admin,
    prospect_id: prospect,
    texte,
  });
  if (error) return { statut: "erreur", message: `Envoi impossible : ${error.message}` };
  const chemin = prospect ? `/prospects/${prospect}#conversation` : "/messages";
  if (admin) await prevenirAppelant(appelant.toLowerCase(), "Tu as une réponse sur Legend Web", texte, chemin);
  else await prevenirResponsables(`Message de ${profil.nom}`, texte, chemin);
  revalidatePath("/messages", "layout");
  if (prospect) revalidatePath(`/prospects/${prospect}`);
  return { statut: "ok", n: (e.statut === "ok" ? e.n : 0) + 1 };
}
