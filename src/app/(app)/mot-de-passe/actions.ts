"use server";

import { revalidatePath } from "next/cache";
import { motDePasseAChoisir } from "@/lib/session-par-lien";
import { createClient } from "@/lib/supabase/server";

export type EtatMotDePasse = { statut: "vide" } | { statut: "ok"; reconnexion?: boolean } | { statut: "erreur"; message: string };

export async function changerMotDePasse(_etat: EtatMotDePasse, formData: FormData): Promise<EtatMotDePasse> {
  const motDePasse = String(formData.get("mot_de_passe") ?? "");
  const confirmation = String(formData.get("confirmation") ?? "");
  if (motDePasse.length < 8) return { statut: "erreur", message: "8 caractères au moins." };
  if (motDePasse !== confirmation) return { statut: "erreur", message: "Les deux mots de passe ne sont pas identiques." };

  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  const parLien = motDePasseAChoisir(auth?.claims);
  const { error } = await supabase.auth.updateUser({ password: motDePasse });
  // Arrivé par le lien, retaper son mot de passe actuel suffit : il s'en est souvenu.
  if (error && !(parLien && error.code === "same_password")) {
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
  if (parLien) {
    // La session du lien ne donne accès qu'à cette page : on en ouvre une vraie, avec le nouveau mot de passe.
    const { error: refus } = await supabase.auth.signInWithPassword({ email: String(auth?.claims.email ?? ""), password: motDePasse });
    if (refus) {
      console.error("Mot de passe choisi, mais connexion à refaire :", refus.code, refus.message);
      await supabase.auth.signOut({ scope: "local" });
      return { statut: "ok", reconnexion: true };
    }
  }
  // Toute autre session ouverte avec ce compte (un autre appareil, ou quelqu'un d'autre) est fermée.
  await supabase.auth.signOut({ scope: "others" });
  // Le menu de l'outil apparaît.
  if (parLien) revalidatePath("/", "layout");
  return { statut: "ok" };
}
