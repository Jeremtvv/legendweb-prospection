"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { jourDeParis } from "@/lib/heure";
import { createClient } from "@/lib/supabase/server";

export type EtatAjout =
  | { statut: "vide" }
  | { statut: "ok"; email: string; admin: boolean }
  | { statut: "erreur"; message: string };

// Ajoute un appelant. La table « equipe » n'accepte que les admins (RLS).
export async function ajouterMembre(_etat: EtatAjout, formData: FormData): Promise<EtatAjout> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const nom = String(formData.get("nom") ?? "").trim();
  const zone = String(formData.get("zone") ?? "").trim() || null;
  const role = formData.get("role") === "admin" ? "admin" : "appelant";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { statut: "erreur", message: "Adresse email invalide." };
  if (!nom) return { statut: "erreur", message: "Indique son prénom." };
  // Un admin a accès à tout : il faut avoir retapé son email pour confirmer.
  if (role === "admin" && String(formData.get("confirmation_admin") ?? "").trim().toLowerCase() !== email) {
    return { statut: "erreur", message: "Pour ajouter un responsable, confirme en retapant exactement son email." };
  }

  const supabase = await createClient();
  const { error } = await supabase.from("equipe").insert({ email, nom, zone, role });
  if (error) {
    return {
      statut: "erreur",
      message: error.code === "23505" ? "Cette adresse fait déjà partie de l'équipe." : `Ajout impossible : ${error.message}`,
    };
  }
  revalidatePath("/equipe");
  return { statut: "ok", email, admin: role === "admin" };
}

export async function modifierMembre(formData: FormData) {
  const email = String(formData.get("email") ?? "");
  const valeurs: Record<string, unknown> = {};
  if (formData.has("zone")) valeurs.zone = String(formData.get("zone")).trim() || null;
  if (formData.has("actif")) valeurs.actif = formData.get("actif") === "true";
  const supabase = await createClient();
  const { error } = await supabase.from("equipe").update(valeurs).eq("email", email);
  if (error) redirect("/equipe?echec=membre");
  revalidatePath("/equipe");
}

const nombre = (v: FormDataEntryValue | null) => Number(String(v ?? "").replace(",", ".")) || 0;
const dateOuAujourdhui = (v: FormDataEntryValue | null) =>
  /^\d{4}-\d{2}-\d{2}$/.test(String(v ?? "")) ? String(v) : jourDeParis();

// Plans d'abonnement et leurs commissions.
export async function enregistrerPlan(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  const valeurs = {
    nom: String(formData.get("nom") ?? "").trim() || "Plan",
    prix_mensuel: nombre(formData.get("prix_mensuel")),
    commission_premier_mois: nombre(formData.get("commission_premier_mois")),
    commission_mensuelle: nombre(formData.get("commission_mensuelle")),
  };
  const supabase = await createClient();
  const { error } = id
    ? await supabase.from("plans").update(valeurs).eq("id", id)
    : await supabase.from("plans").insert({ ...valeurs, ordre: 99 });
  if (error) redirect("/equipe?echec=plan");
  revalidatePath("/equipe");
}

// Un client signé, rapporté par un appelant : les commissions du plan sont recopiées.
export async function ajouterContrat(formData: FormData) {
  const appelant = String(formData.get("appelant") ?? "");
  const prospect = String(formData.get("prospect") ?? "");
  const planId = String(formData.get("plan") ?? "");
  const supabase = await createClient();
  const { data: plan } = await supabase.from("plans").select("*").eq("id", planId).single();
  if (!plan || !prospect) return;
  const { error } = await supabase.from("contrats").insert({
    prospect_id: prospect,
    appelant_email: appelant,
    plan_id: plan.id,
    plan_nom: plan.nom,
    commission_premier_mois: plan.commission_premier_mois,
    commission_mensuelle: plan.commission_mensuelle,
    signe_le: dateOuAujourdhui(formData.get("signe_le")),
  });
  if (error) redirect(`/equipe/${encodeURIComponent(appelant)}?echec=${error.code === "23505" ? "contrat" : "autre"}`);
  revalidatePath(`/equipe/${encodeURIComponent(appelant)}`);
}

export async function resilierContrat(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  const appelant = String(formData.get("appelant") ?? "");
  const supabase = await createClient();
  const { error } = await supabase.from("contrats").update({ resilie_le: dateOuAujourdhui(formData.get("le")) }).eq("id", id);
  if (error) redirect(`/equipe/${encodeURIComponent(appelant)}?echec=resiliation`);
  revalidatePath(`/equipe/${encodeURIComponent(appelant)}`);
}

export async function ajouterVersement(formData: FormData) {
  const appelant = String(formData.get("appelant") ?? "");
  const montant = nombre(formData.get("montant"));
  if (montant <= 0) return;
  const supabase = await createClient();
  const { error } = await supabase.from("versements").insert({
    appelant_email: appelant,
    montant,
    verse_le: dateOuAujourdhui(formData.get("verse_le")),
    note: String(formData.get("note") ?? "").trim() || null,
  });
  if (error) redirect(`/equipe/${encodeURIComponent(appelant)}?echec=versement`);
  revalidatePath(`/equipe/${encodeURIComponent(appelant)}`);
}

// Le virement d'une demande est fait : on l'enregistre comme versement.
export async function virementFait(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  const supabase = await createClient();
  const { data: d } = await supabase.from("demandes_versement").select("*").eq("id", id).eq("statut", "en_attente").single();
  if (!d) return;
  const { data: v } = await supabase
    .from("versements")
    .insert({ appelant_email: d.appelant_email, montant: d.montant, note: `Facture ${d.numero}` })
    .select("id")
    .single();
  // Versement pas enregistré : la demande reste en attente.
  if (!v) redirect(`/equipe/${encodeURIComponent(d.appelant_email)}?echec=versement`);
  await supabase
    .from("demandes_versement")
    .update({ statut: "payee", versement_id: v.id, traitee_le: new Date().toISOString() })
    .eq("id", id);
  revalidatePath("/equipe");
  revalidatePath(`/equipe/${encodeURIComponent(d.appelant_email)}`);
}

// Paliers de bonus : à N clients validés, X € de bonus (une seule fois par appelant).
export async function enregistrerPalier(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  const clients = Math.round(nombre(formData.get("clients")));
  const bonus = nombre(formData.get("bonus"));
  const supabase = await createClient();
  if (formData.get("supprimer")) {
    if (id) await supabase.from("paliers").delete().eq("id", id);
  } else if (clients > 0 && bonus > 0) {
    const { error } = id
      ? await supabase.from("paliers").update({ clients, bonus }).eq("id", id)
      : await supabase.from("paliers").insert({ clients, bonus });
    if (error) redirect(`/equipe?echec=${error.code === "23505" ? "palier_double" : "palier"}`);
  } else redirect("/equipe?echec=palier");
  revalidatePath("/equipe");
}
