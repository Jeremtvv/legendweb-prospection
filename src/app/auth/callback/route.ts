// Arrivée depuis le lien magique : on échange le code contre une session,
// puis on vérifie que l'adresse fait partie des adresses autorisées.

import { NextResponse, type NextRequest } from "next/server";
import { estAutorise } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const code = searchParams.get("code");

  if (!code) return NextResponse.redirect(`${origin}/login?erreur=lien`);

  const supabase = await createClient();
  const { data, error } = await supabase.auth.exchangeCodeForSession(code);

  if (error || !data.user) {
    return NextResponse.redirect(`${origin}/login?erreur=lien`);
  }
  const membre = estAutorise(data.user.email) || (await supabase.rpc("est_membre")).data === true;
  if (!membre) {
    await supabase.auth.signOut();
    return NextResponse.redirect(`${origin}/login?erreur=refuse`);
  }
  // Première connexion ou mot de passe oublié : on va choisir le mot de passe.
  const suite = searchParams.get("suite") === "mot-de-passe" ? "/mot-de-passe" : "/tableau-de-bord";
  return NextResponse.redirect(`${origin}${suite}`);
}
