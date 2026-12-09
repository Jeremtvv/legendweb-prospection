import type { Bonus, Palier } from "@/lib/commissions";
import { createClient } from "@/lib/supabase/server";

// Crédite les paliers atteints (une seule fois chacun), puis lit les bonus et les paliers.
export async function chargerBonus(email: string) {
  const supabase = await createClient();
  await supabase.rpc("crediter_bonus", { appelant_: email });
  const [{ data: bonus }, { data: paliers }] = await Promise.all([
    supabase.from("bonus").select("id, clients, montant, obtenu_le").ilike("appelant_email", email).order("clients"),
    supabase.from("paliers").select("id, clients, bonus").order("clients"),
  ]);
  return { bonus: (bonus ?? []) as Bonus[], paliers: (paliers ?? []) as Palier[] };
}
