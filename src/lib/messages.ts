import { monProfil } from "@/lib/profil";
import { createClient } from "@/lib/supabase/server";

export type Message = {
  id: string;
  appelant_email: string;
  prospect_id: string | null;
  auteur_email: string;
  de_admin: boolean;
  texte: string;
  cree_le: string;
  lu_le: string | null;
  prospects?: { nom: string | null } | null;
};

// Messages venus de l'autre côté et pas encore lus.
export async function nombreNonLus() {
  const profil = await monProfil();
  if (!profil) return 0;
  const supabase = await createClient();
  let q = supabase.from("messages").select("id", { count: "exact", head: true }).is("lu_le", null);
  q = profil.role === "admin" ? q.eq("de_admin", false) : q.eq("de_admin", true).ilike("appelant_email", profil.email);
  const { count } = await q;
  return count ?? 0;
}
