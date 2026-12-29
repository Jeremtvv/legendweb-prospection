import { cookies } from "next/headers";
import { cache } from "react";
import { avecDelai, delaiPublic } from "@/lib/delai";
import { motDePasseAChoisir } from "@/lib/session-par-lien";
import { createClient } from "@/lib/supabase/server";

// La personne connectée fait-elle partie de l'équipe ? (lu une fois par requête)
// Sert aux pages publiques : l'accueil montre le menu de l'outil à un membre connecté.
// Si la base ne répond pas, on finit par afficher la version visiteur (voir delaiPublic).
export const estMembreConnecte = cache(async (): Promise<boolean> => {
  const delai = delaiPublic((await cookies()).getAll());
  return (await avecDelai(lireMembre(), delai)) ?? false;
});

// Arrivé par le lien reçu par email, sans avoir encore choisi son mot de passe : pas de menu.
export const doitChoisirMotDePasse = cache(async (): Promise<boolean> => {
  const supabase = await createClient();
  const { data } = (await avecDelai(supabase.auth.getClaims(), delaiPublic((await cookies()).getAll()))) ?? {};
  return motDePasseAChoisir(data?.claims);
});

async function lireMembre(): Promise<boolean> {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const email = data?.claims?.email as string | undefined;
  if (!email || motDePasseAChoisir(data?.claims)) return false;
  const { data: membre } = await supabase.rpc("est_membre");
  return membre === true;
}
