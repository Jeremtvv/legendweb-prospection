"use server";

import { headers } from "next/headers";
import { estAutorise } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";

export type EtatConnexion =
  | { statut: "vide" }
  | { statut: "envoye"; email: string }
  | { statut: "erreur"; message: string };

export async function envoyerLien(
  _etat: EtatConnexion,
  formData: FormData,
): Promise<EtatConnexion> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();

  if (!email.includes("@")) {
    return { statut: "erreur", message: "Saisis une adresse email valide." };
  }
  if (!estAutorise(email)) {
    return {
      statut: "erreur",
      message: "Cette adresse n'a pas accès à l'outil de prospection.",
    };
  }

  const h = await headers();
  const origine =
    h.get("origin") ??
    `${h.get("x-forwarded-proto") ?? "https"}://${h.get("x-forwarded-host") ?? h.get("host")}`;

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: { emailRedirectTo: `${origine}/auth/callback` },
  });

  if (error) {
    const message =
      error.code === "over_email_send_rate_limit"
        ? "Trop d'emails envoyés depuis une heure. Réessaie un peu plus tard."
        : error.code === "email_address_not_authorized"
          ? "Supabase refuse d'envoyer un email à cette adresse (elle doit être membre de l'équipe Supabase tant qu'on n'a pas notre propre service d'envoi)."
          : `L'envoi du lien a échoué : ${error.message}`;
    return { statut: "erreur", message };
  }

  return { statut: "envoye", email };
}
