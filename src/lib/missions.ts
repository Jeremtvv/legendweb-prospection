import { jourDeParis, jourParle } from "@/lib/heure";
import { createClient } from "@/lib/supabase/server";

// Les missions d'un stagiaire : données par les responsables, cochées par lui.
export type Mission = {
  id: string;
  pour_email: string;
  titre: string;
  consigne: string | null;
  pour_le: string | null; // AAAA-MM-JJ
  retour: string | null; // ce qu'il a écrit en la rendant
  faite_le: string | null;
};

// À faire d'abord, la plus pressée en premier, puis les faites, la dernière en premier.
// La base ne rend à un stagiaire que les siennes.
export async function chargerMissions(): Promise<{ aFaire: Mission[]; faites: Mission[]; erreur: string | null }> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("missions")
    .select("id, pour_email, titre, consigne, pour_le, retour, faite_le")
    .order("faite_le", { ascending: false, nullsFirst: true })
    .order("pour_le", { ascending: true, nullsFirst: false })
    .order("cree_le")
    .limit(500);
  const toutes = (data ?? []) as Mission[];
  return { aFaire: toutes.filter((m) => !m.faite_le), faites: toutes.filter((m) => m.faite_le), erreur: error?.message ?? null };
}

// Pour la pastille du menu.
export async function nombreMissions() {
  const supabase = await createClient();
  const { count } = await supabase.from("missions").select("id", { count: "exact", head: true }).is("faite_le", null);
  return count ?? 0;
}

export function echeance(pour_le: string | null): { texte: string; retard: boolean } | null {
  if (!pour_le) return null;
  const jour = jourParle(`${pour_le}T12:00:00Z`);
  const le = /^\d/.test(jour) ? `le ${jour}` : jour;
  return pour_le < jourDeParis() ? { texte: `En retard, c'était pour ${le}`, retard: true } : { texte: `Pour ${le}`, retard: false };
}
