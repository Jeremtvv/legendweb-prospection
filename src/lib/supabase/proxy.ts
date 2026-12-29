// Rafraîchit la session à chaque requête et protège les pages :
// sans session valide d'un membre de l'équipe, retour à /login.
// L'accueil (/) et la page pour postuler sont ouverts à tous.

import { createServerClient } from "@supabase/ssr";
import { isAuthRetryableFetchError } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { avecDelai, delaiPublic, DELAI_OUTIL } from "@/lib/delai";
import { supabaseEnv } from "@/lib/env";
import { PAGES_ADMIN, PAGES_ARGENT } from "@/lib/pages-admin";
import { pagePublique } from "@/lib/pages-publiques";
import { motDePasseAChoisir, PAGE_MOT_DE_PASSE } from "@/lib/session-par-lien";

export async function updateSession(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const publique = pagePublique(pathname);

  const { url, key } = supabaseEnv();
  if (!url || !key) {
    // Sans configuration, on bloque tout sauf la page de connexion.
    return publique ? NextResponse.next({ request }) : redirection(request, "config");
  }

  let response = NextResponse.next({ request });

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, options),
        );
        Object.entries(headers).forEach(([k, v]) => response.headers.set(k, v));
      },
    },
  });

  // Ne rien mettre entre createServerClient et getClaims (consigne Supabase).
  const reponse = await avecDelai(supabase.auth.getClaims(), publique ? delaiPublic(request.cookies.getAll()) : DELAI_OUTIL);

  // Arrivée par le lien reçu par email : seule la page du mot de passe est ouverte, tant qu'il n'est pas choisi.
  // La page de connexion et les pages publiques restent lisibles ; l'accueil, lui, ramène au mot de passe.
  const bloque = motDePasseAChoisir(reponse?.data?.claims);
  const versMotDePasse = () => {
    const url = request.nextUrl.clone();
    url.pathname = PAGE_MOT_DE_PASSE;
    url.search = "";
    // 303 : un formulaire envoyé vers une autre page n'est pas renvoyé ici, on affiche seulement la page.
    const redirige = NextResponse.redirect(url, 303);
    response.cookies.getAll().forEach((c) => redirige.cookies.set(c));
    return redirige;
  };

  if (pathname === "/" && bloque) return versMotDePasse();
  // Déjà connecté : pas de formulaire de connexion, même un instant. Avec un message d'erreur, la page reste ouverte.
  if (pathname === "/login" && request.method === "GET" && !request.nextUrl.searchParams.has("erreur") && reponse?.data && !bloque) {
    const membre = await avecDelai(supabase.rpc("est_membre"), DELAI_OUTIL);
    if (membre?.data === true) {
      const url = request.nextUrl.clone();
      url.pathname = "/tableau-de-bord";
      const redirige = NextResponse.redirect(url);
      response.cookies.getAll().forEach((c) => redirige.cookies.set(c));
      return redirige;
    }
  }
  if (publique) return response;
  // Base injoignable (en veille) : la personne n'est pas déconnectée, on lui dit d'attendre.
  if (!reponse || isAuthRetryableFetchError(reponse.error)) return redirection(request, "reveil");
  const email = reponse.data?.claims?.email as string | undefined;
  if (!email) return redirection(request);
  // Seule la base décide qui est membre et qui est responsable (table « equipe », compte confirmé).
  const verif = await avecDelai(supabase.rpc("est_membre"), DELAI_OUTIL);
  if (!verif || verif.status >= 500 || verif.status === 0) return redirection(request, "reveil");
  if (!verif.data) return redirection(request, "refuse");
  if (bloque && pathname !== PAGE_MOT_DE_PASSE) return versMotDePasse();
  const parmi = (pages: string[]) => pages.some((p) => pathname === p || pathname.startsWith(`${p}/`));
  if (
    (parmi(PAGES_ADMIN) && !(await supabase.rpc("est_admin")).data) ||
    (parmi(PAGES_ARGENT) && (await supabase.rpc("voit_l_argent")).data === false)
  ) {
    const url = request.nextUrl.clone();
    url.pathname = "/tableau-de-bord";
    url.search = "";
    return NextResponse.redirect(url);
  }
  return response;
}

function redirection(request: NextRequest, erreur?: string) {
  const url = request.nextUrl.clone();
  url.pathname = "/login";
  url.search = erreur ? `?erreur=${erreur}` : "";
  return NextResponse.redirect(url);
}
