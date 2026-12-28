"use server";

import { revalidatePath } from "next/cache";
import { ibanValide } from "@/lib/iban";
import { signaler } from "@/lib/signaler";
import { createClient } from "@/lib/supabase/server";

export type EtatDemande = { statut: "vide" } | { statut: "ok"; numero: string } | { statut: "erreur"; message: string };

async function moi() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  return { supabase, email: ((data?.claims?.email as string | undefined) ?? "").toLowerCase() };
}

export type Saisie = { nom_legal: string | null; siret: string | null; adresse: string | null; iban: string | null };
export type EtatFacturation = { statut: "vide" } | { statut: "ok" } | { statut: "erreur"; message: string; saisie: Saisie };

export async function enregistrerFacturation(_e: EtatFacturation, formData: FormData): Promise<EtatFacturation> {
  const { supabase, email } = await moi();
  const champ = (n: string) => String(formData.get(n) ?? "").trim() || null;
  const saisie: Saisie = {
    nom_legal: champ("nom_legal"),
    siret: champ("siret")?.replace(/\s/g, "") ?? null,
    adresse: champ("adresse"),
    iban: champ("iban")?.replace(/\s/g, "").toUpperCase() ?? null,
  };
  const erreur = (message: string): EtatFacturation => ({ statut: "erreur", message, saisie });
  if (saisie.siret && !/^\d{14}$/.test(saisie.siret)) return erreur("Ton SIRET doit faire 14 chiffres.");
  if (saisie.iban && !ibanValide(saisie.iban)) return erreur("Ton IBAN n'est pas valide : recopie-le depuis ton RIB.");
  const { data: avant } = await supabase.from("facturation").select("iban").eq("email", email).maybeSingle();
  const { error } = await supabase.from("facturation").upsert({ email, ...saisie, maj_le: new Date().toISOString() });
  if (error) return erreur("L'enregistrement n'a pas marché. Réessaie.");
  if (saisie.iban && saisie.iban !== avant?.iban) signaler("iban_modifie");
  revalidatePath("/gains");
  return { statut: "ok" };
}

// Demande de versement : la base vérifie le solde, prépare la facture et l'enregistre.
export async function demanderVersement(_e: EtatDemande, formData: FormData): Promise<EtatDemande> {
  const montant = Math.round(Number(String(formData.get("montant") ?? "").replace(",", ".")) * 100) / 100;
  if (!(montant > 0)) return { statut: "erreur", message: "Indique un montant." };
  const { supabase } = await moi();
  const { data: numero, error } = await supabase.rpc("demander_versement", { montant_: montant });
  if (error) return { statut: "erreur", message: `${error.message}.` };
  signaler("versement_demande", { montant, chemin: "/argent" });
  revalidatePath("/gains");
  return { statut: "ok", numero };
}

export async function annulerDemande(formData: FormData) {
  const { supabase } = await moi();
  await supabase.rpc("annuler_demande", { demande_: String(formData.get("id")) });
  revalidatePath("/gains");
}
