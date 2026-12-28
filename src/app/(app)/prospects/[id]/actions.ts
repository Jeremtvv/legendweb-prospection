"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { nomPropre } from "@/lib/recherches";
import { prevenirResponsables } from "@/lib/notifications";
import { PitchImpossible, ecrirePitch } from "@/lib/pitch";
import { heureDeParis } from "@/lib/heure";
import { monProfil } from "@/lib/profil";
import { enregistrerSignature } from "@/lib/signature";
import { signaler } from "@/lib/signaler";
import { createClient } from "@/lib/supabase/server";

export type EtatContact =
  | { statut: "vide" }
  | { statut: "ok" }
  | { statut: "erreur"; message: string; telephone: string; site: string };

// Téléphone et site saisis à la main sur la fiche (la recherche automatique ne trouve pas tout).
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
      return { statut: "erreur", telephone, site, message: "Téléphone invalide : 10 chiffres, par exemple 01 23 45 67 89." };
    }
  }
  if (site && !/^(https?:\/\/)?([a-z0-9-]+\.)+[a-z]{2,}(\/\S*)?$/i.test(site)) {
    return { statut: "erreur", telephone, site, message: "Site invalide : par exemple www.exemple.fr." };
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("saisir_contact", {
    prospect_: prospectId,
    telephone_: telephone,
    site_: site,
  });
  if (error) return { statut: "erreur", telephone, site, message: `Enregistrement impossible : ${error.message}` };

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
  "refus", "hors_cible", "ne_plus_contacter",
];

// Ces résultats appellent toujours une suite : la date est obligatoire.
const A_DATER = ["a_rappeler", "interesse", "audit_envoye", "rendez_vous"];

export type EtatRelais = { statut: "vide" } | { statut: "ok" } | { statut: "erreur"; message: string };

// L'appelant transmet un prospect chaud aux admins, avec sa note en trois parties.
export async function transmettreProspect(prospectId: string, _e: EtatRelais, formData: FormData): Promise<EtatRelais> {
  const champ = (n: string) => String(formData.get(n) ?? "").trim().slice(0, 2000);
  const [pourquoi, resume, convenu] = [champ("pourquoi"), champ("resume"), champ("convenu")];
  if (pourquoi.length < 3 || resume.length < 3 || convenu.length < 3) {
    return { statut: "erreur", message: "Remplis les trois parties : pourquoi il est chaud, le résumé et ce qui est convenu." };
  }
  const creneauSaisi = champ("creneau");
  const creneau = creneauSaisi ? heureDeParis(creneauSaisi) : null;
  if (creneauSaisi && !creneau) return { statut: "erreur", message: "Créneau invalide." };
  const chaleur = champ("chaleur") === "a_negocier" ? "a_negocier" : "chaud";
  const supabase = await createClient();
  const { error } = await supabase.rpc("transmettre", {
    prospect_: prospectId,
    chaleur_: chaleur,
    pourquoi_: pourquoi,
    resume_: resume,
    convenu_: convenu,
    creneau_: creneau,
  });
  if (error) return { statut: "erreur", message: error.message };
  const { data: p } = await supabase.from("prospects").select("nom").eq("id", prospectId).maybeSingle();
  const nom = nomPropre(p?.nom) || "Une entreprise";
  await prevenirResponsables(
    `Prospect ${chaleur === "chaud" ? "chaud" : "à convaincre"} : ${nom}`,
    `${nom} vient d'être transmis.\n\nPourquoi : ${pourquoi}\nCe qui est convenu : ${convenu}`,
    "/a-conclure",
  );
  signaler("prospect_transmis", { chemin: "/a-conclure" });
  revalidatePath(`/prospects/${prospectId}`);
  revalidatePath("/a-conclure");
  return { statut: "ok" };
}

export type EtatAppel = { statut: "vide" } | { statut: "ok"; resultat: string } | { statut: "erreur"; message: string };

// L'appel entre dans le journal et son résultat devient le statut du prospect.
// suivant : en mode appel, l'adresse à ouvrir une fois le résultat noté.
export async function noterAppel(
  prospectId: string,
  suivant: string | null,
  _etat: EtatAppel,
  formData: FormData,
): Promise<EtatAppel> {
  const resultat = String(formData.get("resultat") ?? "");
  if (!RESULTATS.includes(resultat)) return { statut: "erreur", message: "Résultat inconnu." };
  const note = String(formData.get("note") ?? "").slice(0, 2000);
  const rappelSaisi = String(formData.get("rappel") ?? "");
  const rappel = rappelSaisi ? heureDeParis(rappelSaisi) : null;
  if (rappelSaisi && !rappel) return { statut: "erreur", message: "Date invalide." };
  if (A_DATER.includes(resultat) && !rappel) {
    return { statut: "erreur", message: "Choisis la date de ton prochain appel : c'est ce qui évite de l'oublier." };
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("noter_appel", {
    prospect_: prospectId,
    resultat_: resultat,
    note_: note,
    rappel_le_: rappel,
  });
  if (error) return { statut: "erreur", message: error.message };
  revalidatePath(`/prospects/${prospectId}`);
  if (suivant?.startsWith("/appels/mode")) redirect(suivant);
  return { statut: "ok", resultat };
}

// Client signé, rattaché à la main à son appelant (même s'il s'est inscrit seul après son audit).
export async function signerClient(prospectId: string, _e: EtatRelais, formData: FormData): Promise<EtatRelais> {
  const profil = await monProfil();
  if (profil?.role !== "admin") return { statut: "erreur", message: "Accès refusé." };
  const appelant = String(formData.get("appelant") ?? "").toLowerCase();
  if (!appelant) return { statut: "erreur", message: "Choisis l'appelant qui touche la commission." };
  const echec = await enregistrerSignature({
    prospectId,
    appelant,
    planId: String(formData.get("plan") ?? ""),
    signeLe: String(formData.get("signe_le") ?? ""),
    auteur: profil.email,
  });
  if (echec) {
    return {
      statut: "erreur",
      message: echec === "contrat" ? "Cette entreprise a déjà un contrat en cours." : "Le client n'a pas pu être enregistré. Réessaie.",
    };
  }
  revalidatePath(`/prospects/${prospectId}`);
  revalidatePath("/a-conclure");
  revalidatePath("/messages", "layout");
  revalidatePath(`/equipe/${encodeURIComponent(appelant)}`);
  return { statut: "ok" };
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

// Changer la date du prochain appel, sans noter de nouvel appel.
export async function changerDate(prospectId: string, _e: EtatRelais, formData: FormData): Promise<EtatRelais> {
  const le = heureDeParis(String(formData.get("le") ?? ""));
  if (!le) return { statut: "erreur", message: "Choisis le jour et l'heure." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("changer_date", { prospect_: prospectId, le_: le });
  if (error) return { statut: "erreur", message: error.message };
  revalidatePath(`/prospects/${prospectId}`);
  revalidatePath("/a-rappeler");
  return { statut: "ok" };
}

// Erreur de clic : annule l'appel qu'on vient de noter (la base l'accepte pendant 10 minutes).
export async function annulerAppel(prospectId: string, retour: string | null): Promise<string | null> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("annuler_appel", { prospect_: prospectId });
  if (error) return error.message;
  revalidatePath(`/prospects/${prospectId}`);
  if (retour?.startsWith("/appels/mode")) redirect(retour);
  return null;
}
