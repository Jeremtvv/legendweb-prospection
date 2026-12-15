import { createClient } from "@supabase/supabase-js";
import { connection } from "next/server";
import { requireSupabaseEnv } from "@/lib/env";

// Appelée chaque jour par Vercel (vercel.json) : une petite lecture pour que la base
// gratuite reste active et ne se mette pas en veille. Ne renvoie aucune donnée.
export async function GET() {
  await connection();
  const { url, key } = requireSupabaseEnv();
  const supabase = createClient(url, key, { auth: { persistSession: false } });
  const { error } = await supabase.rpc("peut_se_connecter", { email_: "reveil@legendweb.invalid" });
  if (error) console.error("Réveil de la base : échec", error.message);
  return Response.json({ ok: !error }, { status: error ? 503 : 200 });
}
