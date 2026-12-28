import { type NextRequest } from "next/server";
import { champsExport, chargerExports, csvExport } from "@/lib/export";
import { signaler } from "@/lib/signaler";
import { createClient } from "@/lib/supabase/server";

// CSV des clients (ou d'un seul prospect avec ?id=), à saisir dans Legend Web.
export async function GET(request: NextRequest) {
  const id = request.nextUrl.searchParams.get("id") ?? undefined;
  if (id && !/^[0-9a-f-]{36}$/i.test(id)) return new Response("Identifiant invalide", { status: 400 });

  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) return new Response("Connexion requise", { status: 401 });

  let exports;
  try {
    exports = await chargerExports(supabase, id);
  } catch (e) {
    return new Response(`Lecture impossible : ${(e as Error).message}`, { status: 500 });
  }
  await supabase.rpc("noter_export"); // journal de la page Équipe → Connexions
  signaler("export_clients");
  const origine = request.nextUrl.origin;
  const csv = csvExport(
    exports.map(({ prospect, origine: o }) => champsExport(prospect, o, `${origine}/prospects/${prospect.id}`)),
  );
  const jour = new Date().toISOString().slice(0, 10);
  const nom = id && exports[0] ? `client-${exports[0].prospect.nom}` : "clients";
  const fichier = `${nom}-${jour}`.replace(/[^\p{L}\p{N}-]+/gu, "-").toLowerCase() + ".csv";
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${fichier.replace(/[^\x20-\x7e]/g, "_")}"; filename*=UTF-8''${encodeURIComponent(fichier)}`,
      "Cache-Control": "no-store",
    },
  });
}
