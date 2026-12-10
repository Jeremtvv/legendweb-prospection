"use server";

import { createClient } from "@/lib/supabase/server";

export type EtatMotDePasse = { statut: "vide" } | { statut: "ok" } | { statut: "erreur"; message: string };

export async function changerMotDePasse(_etat: EtatMotDePasse, formData: FormData): Promise<EtatMotDePasse> {
  const motDePasse = String(formData.get("mot_de_passe") ?? "");
  const confirmation = String(formData.get("confirmation") ?? "");
  if (motDePasse.length < 8) return { statut: "erreur", message: "8 caractères au moins." };
  if (motDePasse !== confirmation) return { statut: "erreur", message: "Les deux mots de passe ne sont pas identiques." };

  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password: motDePasse });
  if (error) {
    const message =
      error.code === "same_password"
        ? "C'est déjà ton mot de passe actuel."
        : error.code === "weak_password"
          ? "Mot de passe trop faible : ajoute des chiffres ou des lettres."
          : error.code === "reauthentication_needed"
            ? "Pour des raisons de sécurité, reconnecte-toi avec « Mot de passe oublié » puis recommence."
            : `Changement impossible : ${error.message}`;
    return { statut: "erreur", message };
  }
  // Toute autre session ouverte avec ce compte (un autre appareil, ou quelqu'un d'autre) est fermée.
  await supabase.auth.signOut({ scope: "others" });
  return { statut: "ok" };
}
