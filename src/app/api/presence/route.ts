import { createClient } from "@/lib/supabase/server";

// Signe de vie envoyé chaque minute par src/components/presence.tsx. La base sait qui appelle.
export async function POST() {
  const supabase = await createClient();
  const { error } = await supabase.rpc("signaler_presence");
  if (error) console.error("Présence : échec", error.message);
  return new Response(null, { status: 204 });
}
