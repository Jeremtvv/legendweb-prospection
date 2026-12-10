import { cache } from "react";
import { estAutorise } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";

// La personne connectée fait-elle partie de l'équipe ? (lu une fois par requête)
// Sert aux pages publiques : l'accueil montre le menu de l'outil à un membre connecté.
export const estMembreConnecte = cache(async (): Promise<boolean> => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const email = data?.claims?.email as string | undefined;
  if (!email) return false;
  if (estAutorise(email)) return true;
  const { data: membre } = await supabase.rpc("est_membre");
  return membre === true;
});
