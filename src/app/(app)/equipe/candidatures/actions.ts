"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { type Candidature, DELAIS_REFUS, MOTIFS_REFUS, STATUTS_CANDIDATURE, emailRefus } from "@/lib/candidatures";
import { ESPACE_CV } from "@/lib/cv";
import { envoyerEmail } from "@/lib/email";
import { dansDesMois } from "@/lib/heure";
import { signaler } from "@/lib/signaler";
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
    .update({
      statut,
      ...(statut === "nouvelle" ? { traite_par: null, traite_le: null } : { traite_par: email, traite_le: new Date().toISOString() }),
      // Plus refusée : la personne peut de nouveau postuler.
      ...(statut !== "refusee" ? { retenter_apres: null } : {}),
    })
    .eq("id", id);
  revalidatePath("/equipe/candidatures");
}

export async function supprimerCandidature(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  const { supabase } = await admin();
  // Le CV d'abord : s'il reste, la candidature reste aussi, pour ne pas garder un fichier que plus personne ne voit.
  const { data: c } = await supabase.from("candidatures").select("cv_chemin").eq("id", id).maybeSingle();
  if (c?.cv_chemin) {
    const { error } = await supabase.storage.from(ESPACE_CV).remove([c.cv_chemin]);
    if (error) redirect(`/equipe/candidatures?garde=${id}`);
  }
  await supabase.from("candidatures").delete().eq("id", id);
  revalidatePath("/equipe/candidatures");
}

// Crée l'accès appelant de la personne (comme « Ajouter quelqu'un » dans Équipe),
// puis marque sa candidature comme retenue.
export async function ajouterALEquipe(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  const zone = String(formData.get("zone") ?? "").trim().slice(0, 200) || null;
  const { supabase, email } = await admin();
  const { data: c } = await supabase.from("candidatures").select("prenom, nom, email").eq("id", id).maybeSingle();
  if (!c) redirect("/equipe/candidatures");
  const { error } = await supabase.from("equipe").insert({ email: c.email, nom: `${c.prenom} ${c.nom}`, role: "appelant", zone });
  if (error && error.code !== "23505") redirect(`/equipe/candidatures?echec=${id}`);
  // Sans nom : c'était un candidat il y a un instant.
  if (!error) signaler("membre_ajoute", { chemin: "/equipe" });
  await supabase.from("candidatures").update({ statut: "retenue", traite_par: email, traite_le: new Date().toISOString() }).eq("id", id);
  revalidatePath("/equipe");
  redirect(`/equipe/candidatures?${error ? "deja" : "ajoute"}=${id}`);
}

async function origine() {
  const h = await headers();
  return `${h.get("x-forwarded-proto") ?? "https"}://${h.get("x-forwarded-host") ?? h.get("host")}`;
}

// Envoie l'email de refus et note l'heure d'envoi. Renvoie false si l'envoi n'a pas pu se faire.
async function envoyerRefus(supabase: Awaited<ReturnType<typeof admin>>["supabase"], c: Candidature) {
  const { sujet, texte } = emailRefus(c, await origine());
  const ok = await envoyerEmail({ a: c.email, nom: `${c.prenom} ${c.nom}`, sujet, texte });
  if (ok) await supabase.from("candidatures").update({ email_refus_le: new Date().toISOString() }).eq("id", c.id);
  return ok;
}

// Refus : un motif, un délai avant de repostuler, puis l'email à la personne.
export async function refuserCandidature(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  const choix = String(formData.get("motif") ?? "");
  const precision = String(formData.get("precision") ?? "").trim().slice(0, 600);
  const delai = String(formData.get("delai") ?? "3");
  const motif = choix === "autre" ? precision : [MOTIFS_REFUS[choix], precision].filter(Boolean).join(" ");
  if (!motif || !(delai in DELAIS_REFUS)) redirect(`/equipe/candidatures?refuser=${id}&manque=1#c-${id}`);

  const { supabase, email } = await admin();
  const { data: c } = await supabase
    .from("candidatures")
    .update({
      statut: "refusee",
      motif_refus: motif,
      retenter_apres: Number(delai) > 0 ? dansDesMois(Number(delai)) : null,
      email_refus_le: null,
      traite_par: email,
      traite_le: new Date().toISOString(),
    })
    .eq("id", id)
    .select("*")
    .maybeSingle();
  if (!c) redirect("/equipe/candidatures");
  const ok = await envoyerRefus(supabase, c as Candidature);
  revalidatePath("/equipe/candidatures");
  redirect(`/equipe/candidatures?refusee=${id}&email=${ok ? "ok" : "non"}#c-${id}`);
}

export async function renvoyerEmailRefus(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  const { supabase } = await admin();
  const { data: c } = await supabase.from("candidatures").select("*").eq("id", id).eq("statut", "refusee").maybeSingle();
  if (!c) redirect("/equipe/candidatures");
  const ok = await envoyerRefus(supabase, c as Candidature);
  revalidatePath("/equipe/candidatures");
  redirect(`/equipe/candidatures?refusee=${id}&email=${ok ? "ok" : "non"}#c-${id}`);
}

// L'email est parti depuis la messagerie de l'admin : on le note.
export async function marquerEmailEnvoye(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  const { supabase } = await admin();
  await supabase.from("candidatures").update({ email_refus_le: new Date().toISOString() }).eq("id", id);
  revalidatePath("/equipe/candidatures");
}
