"use server";

import { revalidatePath } from "next/cache";
import type { Retour } from "@/lib/montants";
import { monProfil } from "@/lib/profil";
import { enregistrerSignature } from "@/lib/signature";
import { createClient } from "@/lib/supabase/server";

const REFUSE: Retour = { ok: false, message: "Accès refusé." };
const DEJA_FAIT: Retour = { ok: false, message: "Ce prospect a déjà changé d'étape. Recharge la page pour voir où il en est." };

function revalider(prospectId: string) {
  revalidatePath("/a-conclure");
  revalidatePath(`/prospects/${prospectId}`);
}

// Conclu ou perdu : réservé aux admins (la base le vérifie aussi).
export async function avancerRelais(id: string, etape: "conclu" | "perdu"): Promise<Retour> {
  if ((await monProfil())?.role !== "admin") return REFUSE;
  if (etape !== "conclu" && etape !== "perdu") return REFUSE;
  const supabase = await createClient();
  // Seulement depuis l'étape affichée : un client signé entre-temps par l'autre responsable ne bouge pas.
  const { data: r, error } = await supabase
    .from("relais")
    .update({ etape, maj_le: new Date().toISOString() })
    .eq("id", String(id))
    .in("etape", etape === "conclu" ? ["a_conclure"] : ["a_conclure", "conclu"])
    .select("prospect_id")
    .maybeSingle();
  if (error) return { ok: false, message: "Rien n'a été enregistré. Recharge la page et réessaie." };
  if (!r) return DEJA_FAIT;
  const { error: appel } = await supabase.rpc("noter_appel", { prospect_: r.prospect_id, resultat_: etape, note_: "" });
  revalider(r.prospect_id);
  if (appel) return { ok: false, message: `L'étape est notée ici, mais pas sur la fiche de l'entreprise : ${appel.message}` };
  return { ok: true, message: etape === "conclu" ? "Noté : conclu." : "Noté : perdu." };
}

// Signé : le contrat est au nom de l'appelant qui a trouvé le client (sa commission).
export async function signerRelais(id: string, planId: string, signeLe: string): Promise<Retour> {
  const profil = await monProfil();
  if (profil?.role !== "admin") return REFUSE;
  if (!planId) return { ok: false, message: "Choisis le plan signé." };
  const supabase = await createClient();
  const { data: r } = await supabase.from("relais").select("*").eq("id", String(id)).maybeSingle();
  if (!r || (r.etape !== "a_conclure" && r.etape !== "conclu")) return DEJA_FAIT;
  const echec = await enregistrerSignature({
    prospectId: r.prospect_id,
    appelant: r.appelant_email.toLowerCase(),
    planId: String(planId),
    signeLe: String(signeLe ?? ""),
    auteur: profil.email,
  });
  if (echec) {
    return {
      ok: false,
      message:
        echec === "contrat"
          ? "Cette entreprise a déjà un contrat en cours : rien n'a été enregistré."
          : "La signature n'a pas pu être enregistrée. Réessaie.",
    };
  }
  revalider(r.prospect_id);
  revalidatePath("/messages", "layout");
  revalidatePath(`/equipe/${encodeURIComponent(r.appelant_email)}`);
  return { ok: true, message: "Signature bien enregistrée." };
}
