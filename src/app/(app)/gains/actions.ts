"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export type EtatDemande = { statut: "vide" } | { statut: "ok"; numero: string } | { statut: "erreur"; message: string };

async function moi() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  return { supabase, email: ((data?.claims?.email as string | undefined) ?? "").toLowerCase() };
}

export async function enregistrerFacturation(formData: FormData) {
  const { supabase, email } = await moi();
  const champ = (n: string) => String(formData.get(n) ?? "").trim() || null;
  await supabase.from("facturation").upsert({
    email,
    nom_legal: champ("nom_legal"),
    siret: champ("siret")?.replace(/\s/g, "") ?? null,
    adresse: champ("adresse"),
    iban: champ("iban")?.replace(/\s/g, "").toUpperCase() ?? null,
    maj_le: new Date().toISOString(),
  });
  revalidatePath("/gains");
}

// Demande de versement : la base vérifie le solde, prépare la facture et l'enregistre.
export async function demanderVersement(_e: EtatDemande, formData: FormData): Promise<EtatDemande> {
  const montant = Math.round(Number(String(formData.get("montant") ?? "").replace(",", ".")) * 100) / 100;
  if (!(montant > 0)) return { statut: "erreur", message: "Indique un montant." };
  const { supabase } = await moi();
  const { data: numero, error } = await supabase.rpc("demander_versement", { montant_: montant });
  if (error) return { statut: "erreur", message: `${error.message}.` };
  revalidatePath("/gains");
  return { statut: "ok", numero };
}

export async function annulerDemande(formData: FormData) {
  const { supabase } = await moi();
  await supabase.rpc("annuler_demande", { demande_: String(formData.get("id")) });
  revalidatePath("/gains");
}
