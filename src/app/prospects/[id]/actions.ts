"use server";

import { revalidatePath } from "next/cache";
import { PitchImpossible, ecrirePitch } from "@/lib/pitch";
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

const RESULTATS = [
  "pas_de_reponse", "a_rappeler", "interesse", "audit_envoye", "rendez_vous",
  "client", "refus", "hors_cible", "ne_plus_contacter",
];

// « 2026-12-10T14:30 » saisi à l'heure de Paris → instant UTC.
function heureDeParis(valeur: string): string | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(valeur);
  if (!m) return null;
  const [a, mo, j, h, mi] = m.slice(1).map(Number);
  const supposeUtc = Date.UTC(a, mo - 1, j, h, mi);
  const vuAParis = new Date(new Date(supposeUtc).toLocaleString("en-US", { timeZone: "Europe/Paris" }));
  const vuEnUtc = new Date(new Date(supposeUtc).toLocaleString("en-US", { timeZone: "UTC" }));
  return new Date(supposeUtc - (vuAParis.getTime() - vuEnUtc.getTime())).toISOString();
}

export type EtatAppel = { statut: "vide" } | { statut: "ok"; resultat: string } | { statut: "erreur"; message: string };

// Un clic sur un résultat : l'appel entre dans le journal et devient le statut du prospect.
export async function noterAppel(prospectId: string, _etat: EtatAppel, formData: FormData): Promise<EtatAppel> {
  const resultat = String(formData.get("resultat") ?? "");
  if (!RESULTATS.includes(resultat)) return { statut: "erreur", message: "Résultat inconnu." };
  const note = String(formData.get("note") ?? "").slice(0, 2000);
  const rappelSaisi = String(formData.get("rappel") ?? "");
  const rappel = rappelSaisi ? heureDeParis(rappelSaisi) : null;
  if (rappelSaisi && !rappel) return { statut: "erreur", message: "Date de rappel invalide." };

  const supabase = await createClient();
  const { error } = await supabase.rpc("noter_appel", {
    prospect_: prospectId,
    resultat_: resultat,
    note_: note,
    rappel_le_: rappel,
  });
  if (error) return { statut: "erreur", message: error.message };
  revalidatePath(`/prospects/${prospectId}`);
  return { statut: "ok", resultat };
}

export type EtatPitch = { statut: "vide" } | { statut: "ok" } | { statut: "erreur"; message: string };

// Bouton « Préparer le pitch » : Claude écrit le pitch à partir des faits de la fiche.
export async function preparerPitch(prospectId: string, _etat: EtatPitch): Promise<EtatPitch> {
  const supabase = await createClient();
  const { data: p, error } = await supabase
    .from("prospects")
    .select("nom, metier, ville, domaine, donnees")
    .eq("id", prospectId)
    .maybeSingle();
  if (error || !p) return { statut: "erreur", message: "Fiche introuvable." };
  try {
    const pitch = await ecrirePitch(p);
    const { error: e } = await supabase.rpc("enregistrer_pitch", { prospect_: prospectId, pitch_: pitch });
    if (e) return { statut: "erreur", message: `Enregistrement impossible : ${e.message}` };
  } catch (e) {
    if (e instanceof PitchImpossible) return { statut: "erreur", message: e.message };
    throw e;
  }
  revalidatePath(`/prospects/${prospectId}`);
  revalidatePath("/appels/mode");
  return { statut: "ok" };
}
