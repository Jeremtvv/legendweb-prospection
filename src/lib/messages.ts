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

// Par prospect : nombre de messages et de non lus (venus de l'autre côté).
export async function bullesParProspect(ids: string[]) {
  const res = new Map<string, { total: number; nonLus: number }>();
  if (ids.length === 0) return res;
  const profil = await monProfil();
  const admin = profil?.role === "admin";
  const supabase = await createClient();
  const { data } = await supabase.from("messages").select("prospect_id, de_admin, lu_le").in("prospect_id", ids);
  for (const m of data ?? []) {
    const b = res.get(m.prospect_id) ?? { total: 0, nonLus: 0 };
    b.total++;
    if (!m.lu_le && m.de_admin !== admin) b.nonLus++;
    res.set(m.prospect_id, b);
  }
  return res;
}

// Alertes de rappel arrivées à échéance (pas encore faites).
export async function nombreAlertesDues() {
  const profil = await monProfil();
  if (!profil) return 0;
  const supabase = await createClient();
  const { count } = await supabase
    .from("alertes")
    .select("id", { count: "exact", head: true })
    .ilike("email", profil.email)
    .is("faite_le", null)
    .lte("le", new Date().toISOString());
  return count ?? 0;
}

// Compteur du menu « À rappeler » : rappels et nouveaux essais arrivés à échéance, plus les alertes échues.
export async function nombreARappeler() {
  const supabase = await createClient();
  const { count } = await supabase
    .from("prospects")
    .select("id", { count: "exact", head: true })
    .in("statut", ["a_rappeler", "pas_de_reponse"])
    .eq("canal", "telephone")
    .lte("prochain_appel", new Date().toISOString());
  return (count ?? 0) + (await nombreAlertesDues());
}
