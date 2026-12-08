// Rafraîchit la session à chaque requête et protège les pages :
// sans session valide d'une adresse autorisée, retour à /login.

import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { estAutorise, supabaseEnv } from "@/lib/env";

const PAGES_PUBLIQUES = ["/login", "/auth/"];

export async function updateSession(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const publique = PAGES_PUBLIQUES.some((p) => pathname.startsWith(p));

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
  const { data } = await supabase.auth.getClaims();
  const email = data?.claims?.email as string | undefined;

  if (publique) return response;
  if (!email) return redirection(request);
  if (!estAutorise(email)) return redirection(request, "refuse");
  return response;
}

function redirection(request: NextRequest, erreur?: string) {
  const url = request.nextUrl.clone();
  url.pathname = "/login";
  url.search = erreur ? `?erreur=${erreur}` : "";
  return NextResponse.redirect(url);
}
