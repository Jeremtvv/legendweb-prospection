"use server";

import { revalidatePath } from "next/cache";
import { type Contrat, type Demande, type Facture, type Versement, cagnotte } from "@/lib/commissions";
import { chargerBonus } from "@/lib/bonus";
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

// Demande de versement : vérifie le solde, prépare la facture et l'enregistre.
export async function demanderVersement(_e: EtatDemande, formData: FormData): Promise<EtatDemande> {
  const montant = Math.round(Number(String(formData.get("montant") ?? "").replace(",", ".")) * 100) / 100;
  if (!(montant > 0)) return { statut: "erreur", message: "Indique un montant." };
  const { supabase, email } = await moi();

  const [fact, contrats, versements, demandes] = await Promise.all([
    supabase.from("facturation").select("*").eq("email", email).maybeSingle(),
    supabase.from("contrats").select("*").ilike("appelant_email", email),
    supabase.from("versements").select("*").ilike("appelant_email", email),
    supabase.from("demandes_versement").select("montant, statut, numero").ilike("appelant_email", email),
  ]);
  const f = fact.data;
  if (!f?.nom_legal || !f.siret || !f.adresse || !f.iban) {
    return { statut: "erreur", message: "Remplis d'abord tes coordonnées de facturation (nom, SIRET, adresse, IBAN)." };
  }
  if (!/^\d{14}$/.test(f.siret)) return { statut: "erreur", message: "Ton SIRET doit faire 14 chiffres." };
  const { bonus } = await chargerBonus(email);
  const { disponible } = cagnotte(
    (contrats.data ?? []) as Contrat[],
    (versements.data ?? []) as Versement[],
    (demandes.data ?? []) as Pick<Demande, "montant" | "statut">[],
    bonus,
  );
  if (montant > disponible) {
    return { statut: "erreur", message: `Tu peux demander au plus ${disponible.toLocaleString("fr-FR")} €.` };
  }

  const maintenant = new Date();
  const numero = `${f.siret.slice(-4)}-${maintenant.getFullYear()}-${String((demandes.data?.length ?? 0) + 1).padStart(3, "0")}`;
  const facture: Facture = {
    numero,
    date: maintenant.toISOString().slice(0, 10),
    emetteur: { nom: f.nom_legal, siret: f.siret, adresse: f.adresse, email, iban: f.iban },
    client: "Legend Web",
    libelle: "Commissions d'apport d'affaires et bonus (clients rapportés à Legend Web)",
    montant,
  };
  const { error } = await supabase.from("demandes_versement").insert({ appelant_email: email, montant, numero, facture });
  if (error) return { statut: "erreur", message: `Demande impossible : ${error.message}` };
  revalidatePath("/gains");
  return { statut: "ok", numero };
}

export async function annulerDemande(formData: FormData) {
  const { supabase } = await moi();
  await supabase.from("demandes_versement").update({ statut: "annulee", traitee_le: new Date().toISOString() }).eq("id", String(formData.get("id")));
  revalidatePath("/gains");
}
