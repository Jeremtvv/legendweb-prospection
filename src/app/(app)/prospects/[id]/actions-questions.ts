"use server";

import { revalidatePath } from "next/cache";
import { monProfil } from "@/lib/profil";
import { type Echange, QuestionImpossible, coutMax, questionsActives, repondre } from "@/lib/questions";
import { createClient } from "@/lib/supabase/server";

export type EtatQuestion = { statut: "vide" } | { statut: "ok" } | { statut: "erreur"; message: string };

const echec = (message: string): EtatQuestion => ({ statut: "erreur", message });

export async function poserQuestion(prospectId: string, _e: EtatQuestion, formData: FormData): Promise<EtatQuestion> {
  const profil = await monProfil();
  if (profil?.role !== "admin") return echec("Accès refusé.");
  if (!questionsActives()) return echec("Pas encore activé sur ce serveur.");
  const question = String(formData.get("question") ?? "").trim().slice(0, 500);
  if (!question) return echec("Écris ta question.");

  const supabase = await createClient();
  const [{ data: p }, { data: avant }] = await Promise.all([
    supabase.from("prospects").select("nom, metier, ville, domaine, donnees").eq("id", prospectId).maybeSingle(),
    supabase
      .from("questions_fiche")
      .select("question, reponse")
      .eq("prospect_id", prospectId)
      .not("reponse", "is", null)
      .order("cree_le", { ascending: false })
      .limit(3),
  ]);
  if (!p) return echec("Fiche introuvable.");

  try {
    // Réservé avant l'appel : sans place sous le plafond du mois, rien ne part et rien n'est dépensé.
    const { data: id, error } = await supabase.rpc("reserver_question", { prospect_: prospectId, question_: question, cout_max_: coutMax() });
    if (error) return echec("La question n'a pas pu être enregistrée. Réessaie.");
    if (!id) return echec("Le plafond de dépense du mois est atteint : ça repart le 1er du mois prochain.");
    const { reponse, cout } = await repondre(p, ((avant ?? []) as Echange[]).reverse(), question);
    const { error: e } = await supabase.rpc("terminer_question", { id_: id, reponse_: reponse, cout_: cout });
    if (e) return echec("La réponse n'a pas pu être enregistrée. Réessaie.");
  } catch (e) {
    if (e instanceof QuestionImpossible) return echec(e.message);
    throw e;
  }
  revalidatePath(`/prospects/${prospectId}`);
  return { statut: "ok" };
}
