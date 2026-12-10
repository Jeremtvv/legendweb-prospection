import { createClient } from "@/lib/supabase/server";

export { DISPONIBILITES, SITUATIONS } from "@/lib/candidatures-libelles";

export const STATUTS_CANDIDATURE: Record<string, string> = {
  nouvelle: "Nouvelle",
  contactee: "Contactée",
  retenue: "Retenue",
  refusee: "Refusée",
};

export type Candidature = {
  id: string;
  cree_le: string;
  prenom: string;
  nom: string;
  email: string;
  telephone: string;
  ville: string;
  situation: string;
  disponibilite: string;
  experience: string | null;
  motivation: string;
  source: string | null;
  statut: string;
  traite_par: string | null;
  traite_le: string | null;
};

// Le nombre de candidatures pas encore traitées (0 pour un appelant : la RLS ne lui montre rien).
export async function nombreCandidatures() {
  const supabase = await createClient();
  const { count } = await supabase.from("candidatures").select("id", { count: "exact", head: true }).eq("statut", "nouvelle");
  return count ?? 0;
}
