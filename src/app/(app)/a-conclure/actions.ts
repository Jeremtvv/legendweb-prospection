"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { monProfil } from "@/lib/profil";
import { enregistrerSignature } from "@/lib/signature";
import { createClient } from "@/lib/supabase/server";

function revalider(prospectId: string) {
  revalidatePath("/a-conclure");
  revalidatePath(`/prospects/${prospectId}`);
}

// Conclu ou perdu : réservé aux admins (la base le vérifie aussi).
export async function avancerRelais(formData: FormData) {
  if ((await monProfil())?.role !== "admin") return;
  const id = String(formData.get("id") ?? "");
  const etape = String(formData.get("etape") ?? "");
  if (etape !== "conclu" && etape !== "perdu") return;
  const supabase = await createClient();
  const { data: r } = await supabase.from("relais").select("prospect_id").eq("id", id).single();
  if (!r) return;
  await supabase.from("relais").update({ etape, maj_le: new Date().toISOString() }).eq("id", id);
  await supabase.rpc("noter_appel", { prospect_: r.prospect_id, resultat_: etape, note_: String(formData.get("note") ?? "") });
  revalider(r.prospect_id);
}

// Signé : le contrat est au nom de l'appelant qui a trouvé le client (sa commission).
export async function signerRelais(formData: FormData) {
  const profil = await monProfil();
  if (profil?.role !== "admin") return;
  const supabase = await createClient();
  const { data: r } = await supabase.from("relais").select("*").eq("id", String(formData.get("id") ?? "")).maybeSingle();
  if (!r || r.etape === "signe") return;
  const echec = await enregistrerSignature({
    prospectId: r.prospect_id,
    appelant: r.appelant_email.toLowerCase(),
    planId: String(formData.get("plan") ?? ""),
    signeLe: String(formData.get("signe_le") ?? ""),
    auteur: profil.email,
  });
  if (echec) redirect(`/a-conclure?echec=${echec}`);
  revalider(r.prospect_id);
  revalidatePath("/messages", "layout");
  revalidatePath(`/equipe/${encodeURIComponent(r.appelant_email)}`);
}
