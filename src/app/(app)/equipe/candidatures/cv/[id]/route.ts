import { NextResponse } from "next/server";
import { ESPACE_CV } from "@/lib/cv";
import { createClient } from "@/lib/supabase/server";

const erreur = (message: string, status: number) =>
  new Response(message, { status, headers: { "Content-Type": "text/plain; charset=utf-8" } });

// Ouvre le CV d'une candidature avec un lien valable une minute.
// La RLS ne laisse lire la candidature et le fichier qu'aux admins.
export async function GET(_requete: Request, { params }: RouteContext<"/equipe/candidatures/cv/[id]">) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: c } = await supabase.from("candidatures").select("cv_chemin").eq("id", id).maybeSingle();
  if (!c?.cv_chemin) return erreur("Pas de CV pour cette candidature.", 404);
  const { data } = await supabase.storage.from(ESPACE_CV).createSignedUrl(c.cv_chemin, 60);
  if (!data) return erreur("Le CV n'a pas pu être ouvert. Réessaie dans un instant.", 404);
  return NextResponse.redirect(data.signedUrl, { headers: { "Cache-Control": "no-store" } });
}
