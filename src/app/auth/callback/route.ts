// Arrivée depuis le lien magique : on échange le code contre une session,
// puis la base relie ce compte à la personne de l'équipe : le lien prouve que l'adresse est bien la sienne.

import { NextResponse, type NextRequest } from "next/server";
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
  const { data: membre, error: panne } = await supabase.rpc("rattacher_compte");
  if (membre !== true) {
    await supabase.auth.signOut({ scope: "local" });
    return NextResponse.redirect(`${origin}/login?erreur=${panne ? "reveil" : "refuse"}`);
  }
  // Première connexion ou mot de passe oublié : on va choisir le mot de passe.
  const suite = searchParams.get("suite") === "mot-de-passe" ? "/mot-de-passe" : "/tableau-de-bord";
  return NextResponse.redirect(`${origin}${suite}`);
}
