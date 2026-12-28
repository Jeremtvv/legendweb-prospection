"use server";

import { DISPONIBILITES, SITUATIONS } from "@/lib/candidatures-libelles";
import { dateLongue } from "@/lib/candidatures";
import { ESPACE_CV, erreurCv } from "@/lib/cv";
import { signaler } from "@/lib/signaler";
import { createClient } from "@/lib/supabase/server";

export type Valeurs = Record<string, string>;
export type EtatCandidature =
  | { statut: "vide" }
  | { statut: "envoye"; prenom: string; deja?: boolean }
  | { statut: "erreur"; message: string; valeurs: Valeurs };

const CHAMPS = ["prenom", "nom", "email", "telephone", "ville", "situation", "disponibilite", "source", "experience", "motivation"];

// Envoi d'une candidature depuis la page publique. Les robots sont écartés sans le leur dire.
export async function postuler(_etat: EtatCandidature, formData: FormData): Promise<EtatCandidature> {
  const v: Valeurs = Object.fromEntries(CHAMPS.map((c) => [c, String(formData.get(c) ?? "").trim()]));
  v.email = v.email.toLowerCase();
  v.accord = formData.get("accord") === "on" ? "on" : "";
  const erreur = (message: string): EtatCandidature => ({ statut: "erreur", message, valeurs: v });

  // Pièges à robots : un champ caché rempli, ou un formulaire envoyé en moins de 3 secondes.
  const ouvertLe = Number(formData.get("ouvert_le") || 0);
  if (String(formData.get("site_web") ?? "") || (ouvertLe && Date.now() - ouvertLe < 3000)) {
    return { statut: "envoye", prenom: v.prenom };
  }

  if (!v.prenom || !v.nom) return erreur("Indique ton prénom et ton nom.");
  if (v.prenom.length > 80 || v.nom.length > 80) return erreur("Ton prénom ou ton nom est trop long.");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.email) || v.email.length > 200) return erreur("Ton adresse email n'est pas valide.");
  if (v.telephone.replace(/\D/g, "").length < 9 || v.telephone.length > 30) return erreur("Ton numéro de téléphone n'est pas valide.");
  if (!v.ville || v.ville.length > 120) return erreur("Indique ta ville.");
  if (!(v.situation in SITUATIONS)) return erreur("Choisis ta situation.");
  if (!(v.disponibilite in DISPONIBILITES)) return erreur("Choisis le temps que tu peux y consacrer.");
  if (v.motivation.length < 10) return erreur("Dis-nous en quelques mots pourquoi ça t'intéresse.");
  if (v.motivation.length > 3000 || v.experience.length > 2000 || v.source.length > 200) return erreur("Un de tes textes est trop long.");
  const cv = formData.get("cv");
  const souciCv = await erreurCv(cv);
  if (souciCv) return erreur(souciCv);
  if (formData.get("accord") !== "on") return erreur("Coche la case pour qu'on puisse garder ta candidature.");

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("postuler_avec_cv", {
    prenom_: v.prenom,
    nom_: v.nom,
    email_: v.email,
    telephone_: v.telephone,
    ville_: v.ville,
    situation_: v.situation,
    disponibilite_: v.disponibilite,
    experience_: v.experience,
    motivation_: v.motivation,
    source_: v.source,
  });
  if (error) return erreur("L'envoi n'a pas marché. Vérifie tes réponses et réessaie.");
  const { reponse, chemin } = data as { reponse: string; chemin?: string };
  if (reponse === "trop") return erreur("Beaucoup de candidatures arrivent en ce moment. Réessaie dans une heure.");
  if (reponse.startsWith("attendre ")) {
    return erreur(`Ta dernière candidature n'a pas été retenue. Tu pourras repostuler à partir du ${dateLongue(reponse.slice(9))}.`);
  }
  if (chemin) {
    const { error: echec } = await supabase.storage.from(ESPACE_CV).upload(chemin, cv as File, { contentType: "application/pdf" });
    if (echec) {
      // Sans son CV, la candidature est retirée : la personne peut la renvoyer tout de suite.
      await supabase.rpc("annuler_candidature_sans_cv", { chemin_: chemin });
      return erreur("Ton CV n'a pas pu être envoyé. Réessaie dans un instant.");
    }
  }
  if (reponse !== "deja") signaler("candidature", { chemin: "/equipe/candidatures" });
  return { statut: "envoye", prenom: v.prenom, deja: reponse === "deja" };
}
