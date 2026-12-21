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
  motif_refus: string | null;
  retenter_apres: string | null;
  email_refus_le: string | null;
  cv_chemin: string | null;
};

// Les motifs de refus proposés (la phrase est reprise telle quelle dans l'email).
export const MOTIFS_REFUS: Record<string, string> = {
  profil: "Ton profil ne correspond pas à ce qu'on cherche pour le moment.",
  place: "On n'a pas de place pour de nouveaux appelants en ce moment.",
  temps: "Le temps que tu peux y consacrer est trop court pour l'instant.",
  details: "Ta candidature ne nous en disait pas assez sur toi et ta motivation.",
  autre: "Autre (écris-le ci-dessous)",
};

// Le délai avant de pouvoir repostuler, en mois.
export const DELAIS_REFUS: Record<string, string> = {
  "0": "Dès maintenant",
  "1": "Dans 1 mois",
  "3": "Dans 3 mois",
  "6": "Dans 6 mois",
  "12": "Dans 1 an",
};

export function dateLongue(jour: string) {
  return new Date(`${jour}T12:00:00Z`).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Paris" });
}

// L'email de refus : le motif, et à partir de quand repostuler.
export function emailRefus(c: Pick<Candidature, "prenom" | "motif_refus" | "retenter_apres">, origine: string) {
  const aujourdhui = new Date().toISOString().slice(0, 10);
  const quand =
    c.retenter_apres && c.retenter_apres > aujourdhui
      ? `Tu pourras repostuler à partir du ${dateLongue(c.retenter_apres)}`
      : "Tu peux repostuler quand tu veux";
  return {
    sujet: "Ta candidature chez Legend Web",
    texte: [
      `Bonjour ${c.prenom},`,
      "Merci d'avoir postulé pour devenir appelant chez Legend Web, et d'avoir pris le temps de te présenter.",
      "Après avoir lu ta candidature, on ne peut pas la retenir pour le moment.",
      c.motif_refus ? `Pourquoi : ${c.motif_refus}` : null,
      `${quand} : ${origine}/postuler`,
      "Bonne continuation,\nL'équipe Legend Web",
    ]
      .filter(Boolean)
      .join("\n\n"),
  };
}

// Le nombre de candidatures pas encore traitées (0 pour un appelant : la RLS ne lui montre rien).
export async function nombreCandidatures() {
  const supabase = await createClient();
  const { count } = await supabase.from("candidatures").select("id", { count: "exact", head: true }).eq("statut", "nouvelle");
  return count ?? 0;
}
