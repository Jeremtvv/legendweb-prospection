"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { isAuthRetryableFetchError } from "@supabase/supabase-js";
import { estAutorise } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";

// Admins (EMAILS_AUTORISES) ou membres actifs de l'équipe (appelants).
async function aAcces(email: string) {
  if (estAutorise(email)) return true;
  const supabase = await createClient();
  const { data, status } = await supabase.rpc("peut_se_connecter", { email_: email });
  // Base injoignable : ne pas faire croire à un refus, la connexion dira ce qui se passe.
  return data === true || status === 0 || status >= 500;
}

const BASE_EN_VEILLE = "La base de données se réveille. Réessaie dans une ou deux minutes.";

export type EtatConnexion =
  | { statut: "vide" }
  | { statut: "envoye"; email: string }
  | { statut: "erreur"; message: string; email?: string };

// Connexion habituelle : email et mot de passe. La session dure ensuite des semaines.
export async function seConnecter(_etat: EtatConnexion, formData: FormData): Promise<EtatConnexion> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const motDePasse = String(formData.get("mot_de_passe") ?? "");
  if (!email.includes("@") || !motDePasse) {
    return { statut: "erreur", email, message: "Saisis ton email et ton mot de passe." };
  }
  if (!(await aAcces(email))) {
    return { statut: "erreur", message: "Cette adresse n'a pas accès à l'outil de prospection." };
  }
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password: motDePasse });
  if (error) {
    return {
      statut: "erreur",
      email,
      message:
        error.code === "invalid_credentials"
          ? "Email ou mot de passe incorrect. Pas encore de mot de passe ? Utilise « Première connexion » ci-dessous."
          : isAuthRetryableFetchError(error)
            ? BASE_EN_VEILLE
            : `Connexion impossible : ${error.message}`,
    };
  }
  // La barre du haut (dans le layout racine) passe au menu de l'outil.
  revalidatePath("/", "layout");
  redirect("/tableau-de-bord");
}

// Première connexion ou mot de passe oublié : un seul email, qui mène à la page
// où l'on choisit son mot de passe.
export async function envoyerLien(_etat: EtatConnexion, formData: FormData): Promise<EtatConnexion> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();

  if (!email.includes("@")) {
    return { statut: "erreur", message: "Saisis une adresse email valide." };
  }
  if (!(await aAcces(email))) {
    return { statut: "erreur", message: "Cette adresse n'a pas accès à l'outil de prospection." };
  }

  const h = await headers();
  const origine =
    h.get("origin") ??
    `${h.get("x-forwarded-proto") ?? "https"}://${h.get("x-forwarded-host") ?? h.get("host")}`;

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: { emailRedirectTo: `${origine}/auth/callback?suite=mot-de-passe` },
  });

  if (error) {
    const message =
      error.code === "over_email_send_rate_limit"
        ? "Trop d'emails envoyés depuis une heure. Réessaie un peu plus tard."
        : error.code === "email_address_not_authorized"
          ? "Supabase refuse d'envoyer un email à cette adresse (elle doit être membre de l'équipe Supabase tant qu'on n'a pas notre propre service d'envoi)."
          : isAuthRetryableFetchError(error)
            ? BASE_EN_VEILLE
            : `L'envoi du lien a échoué : ${error.message}`;
    return { statut: "erreur", message };
  }

  return { statut: "envoye", email };
}
