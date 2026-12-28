import { cookies } from "next/headers";
import { signaler, signalerBilan } from "@/lib/signaler";
import { createClient } from "@/lib/supabase/server";
import { VISITE } from "@/lib/visite";

// Signe de vie envoyé chaque minute par src/components/presence.tsx. La base sait qui appelle.
export async function POST() {
  const supabase = await createClient();
  const { error } = await supabase.rpc("signaler_presence");
  if (error) console.error("Présence : échec", error.message);

  // Sans ce petit cookie, la personne arrive : on le signale une fois, pas chaque minute.
  const biscuits = await cookies();
  if (!biscuits.has(VISITE.nom)) {
    signaler("connexion");
    signalerBilan();
  }
  biscuits.set(VISITE.nom, "1", { maxAge: VISITE.secondes, httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/" });
  return new Response(null, { status: 204 });
}
