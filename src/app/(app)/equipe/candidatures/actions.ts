"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { STATUTS_CANDIDATURE } from "@/lib/candidatures";
import { createClient } from "@/lib/supabase/server";

// La RLS ne laisse faire que les admins : un appelant ne change rien.
async function admin() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  return { supabase, email: ((data?.claims?.email as string | undefined) ?? "").toLowerCase() };
}

export async function changerStatut(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  const statut = String(formData.get("statut") ?? "");
  if (!(statut in STATUTS_CANDIDATURE)) return;
  const { supabase, email } = await admin();
  await supabase
    .from("candidatures")
    .update(statut === "nouvelle" ? { statut, traite_par: null, traite_le: null } : { statut, traite_par: email, traite_le: new Date().toISOString() })
    .eq("id", id);
  revalidatePath("/equipe/candidatures");
}

export async function supprimerCandidature(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  const { supabase } = await admin();
  await supabase.from("candidatures").delete().eq("id", id);
  revalidatePath("/equipe/candidatures");
}

// Crée l'accès appelant de la personne (comme « Ajouter quelqu'un » dans Équipe),
// puis marque sa candidature comme retenue.
export async function ajouterALEquipe(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  const { supabase, email } = await admin();
  const { data: c } = await supabase.from("candidatures").select("prenom, nom, email").eq("id", id).maybeSingle();
  if (!c) redirect("/equipe/candidatures");
  const { error } = await supabase.from("equipe").insert({ email: c.email, nom: `${c.prenom} ${c.nom}`, role: "appelant", zone: null });
  if (error && error.code !== "23505") redirect(`/equipe/candidatures?echec=${id}`);
  await supabase.from("candidatures").update({ statut: "retenue", traite_par: email, traite_le: new Date().toISOString() }).eq("id", id);
  revalidatePath("/equipe");
  redirect(`/equipe/candidatures?${error ? "deja" : "ajoute"}=${id}`);
}
