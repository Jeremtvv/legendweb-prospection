"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export type EtatContact = { statut: "vide" } | { statut: "ok" } | { statut: "erreur"; message: string };

// Téléphone et site saisis à la main sur la fiche (en attendant les données Google de l'étape 14).
export async function enregistrerContact(
  prospectId: string,
  _etat: EtatContact,
  formData: FormData,
): Promise<EtatContact> {
  const telephone = String(formData.get("telephone") ?? "").trim();
  const site = String(formData.get("site") ?? "").trim();

  if (telephone) {
    const chiffres = telephone.replace(/\D/g, "").replace(/^(0033|33)0?/, "0");
    if (!/^0[1-9]\d{8}$/.test(chiffres)) {
      return { statut: "erreur", message: "Téléphone invalide : 10 chiffres, par exemple 01 23 45 67 89." };
    }
  }
  if (site && !/^(https?:\/\/)?([a-z0-9-]+\.)+[a-z]{2,}(\/\S*)?$/i.test(site)) {
    return { statut: "erreur", message: "Site invalide : par exemple www.exemple.fr." };
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("saisir_contact", {
    prospect_: prospectId,
    telephone_: telephone,
    site_: site,
  });
  if (error) return { statut: "erreur", message: `Enregistrement impossible : ${error.message}` };

  revalidatePath(`/prospects/${prospectId}`);
  return { statut: "ok" };
}

// Bouton « Analyser le site » : met une tâche « site » dans la file du worker.
export async function lancerAnalyseSite(prospectId: string, _etat: string | null): Promise<string | null> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("analyser_site", { prospect_: prospectId });
  if (error) return `Impossible : ${error.message}`;
  revalidatePath(`/prospects/${prospectId}`);
  return null;
}
