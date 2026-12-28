"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { signaler } from "@/lib/signaler";
import { envoyerParLaBoite } from "@/lib/smtp";
import { createClient } from "@/lib/supabase/server";

// La RLS et les fonctions SQL ne laissent faire que les responsables.
const retour = (code: string, id?: string): never => {
  revalidatePath("/emails");
  redirect(`/emails?info=${code}${id ? `&id=${id}#e-${id}` : ""}`);
};

const champ = (f: FormData, nom: string) => String(f.get(nom) ?? "").replace(/\r\n/g, "\n").trim();

function lire(f: FormData) {
  return {
    destinataire: champ(f, "destinataire"),
    email: champ(f, "email").toLowerCase(),
    contexte: champ(f, "contexte") || null,
    sujet: champ(f, "sujet").replace(/\s+/g, " "),
    texte: champ(f, "texte"),
  };
}

const codeErreur = (code?: string) => (code === "23505" ? "double" : code === "23514" ? "invalide" : "echec");

export async function ajouterEmail(formData: FormData) {
  const supabase = await createClient();
  const { data, error } = await supabase.from("emails_prospection").insert(lire(formData)).select("id").single();
  if (error) retour(codeErreur(error.code));
  retour("ajoute", data!.id);
}

// Enregistre ce qui est à l'écran. Renvoie l'id seulement si le brouillon existe encore.
async function enregistrer(supabase: Awaited<ReturnType<typeof createClient>>, formData: FormData) {
  const id = champ(formData, "id");
  const { data, error } = await supabase
    .from("emails_prospection")
    .update(lire(formData))
    .eq("id", id)
    .eq("statut", "brouillon")
    .select("id, email, sujet, texte");
  // Adresse déjà utilisée : on garde quand même le reste de ce qui a été écrit.
  if (error?.code === "23505") {
    const { destinataire, contexte, sujet, texte } = lire(formData);
    await supabase.from("emails_prospection").update({ destinataire, contexte, sujet, texte }).eq("id", id).eq("statut", "brouillon");
  }
  if (error) retour(codeErreur(error.code), id);
  if (!data?.length) retour("absent", id);
  return data![0] as { id: string; email: string; sujet: string; texte: string };
}

export async function enregistrerEmail(formData: FormData) {
  const m = await enregistrer(await createClient(), formData);
  retour("enregistre", m.id);
}

// Un essai, envoyé seulement à la personne connectée. Ne compte pas comme un envoi.
export async function essayerEmail(formData: FormData) {
  const supabase = await createClient();
  const [{ data }, { data: admin }] = await Promise.all([supabase.auth.getClaims(), supabase.rpc("est_admin")]);
  const moi = data?.claims?.email as string | undefined;
  if (!moi || admin !== true) retour("echec");
  const m = await enregistrer(supabase, formData);
  const r = await envoyerParLaBoite({ a: moi!, sujet: `[Essai] ${m.sujet}`, texte: m.texte });
  retour(r.etat === "parti" ? "essai" : "essai_rate", m.id);
}

// Ce qui part est exactement ce qui est à l'écran : on enregistre, on réserve, puis on envoie.
export async function envoyerEmailProspection(formData: FormData) {
  const supabase = await createClient();
  const m = await enregistrer(supabase, formData);
  const { data: reserve, error } = await supabase.rpc("reserver_email", { id_: m.id });
  if (error) retour("echec", m.id);
  if (reserve !== "ok") retour(String(reserve), m.id);
  const r = await envoyerParLaBoite({ a: m.email, sujet: m.sujet, texte: m.texte });
  if (r.etat === "incertain") retour("incertain", m.id);
  const { error: note } = await supabase.rpc("terminer_email", {
    id_: m.id,
    parti_: r.etat === "parti",
    erreur_: r.etat === "parti" ? null : r.raison,
  });
  if (note) retour("incertain", m.id);
  if (r.etat === "parti") signaler("email_envoye", { chemin: "/emails" });
  retour(r.etat === "parti" ? "envoye" : "refuse", m.id);
}

// Un envoi coupé en route : un responsable a regardé, il dit si l'email est parti.
export async function trancherEmail(formData: FormData) {
  const id = champ(formData, "id");
  const parti = champ(formData, "parti") === "oui";
  const supabase = await createClient();
  const { error } = await supabase.rpc("terminer_email", { id_: id, parti_: parti });
  if (!error && parti) signaler("email_envoye", { chemin: "/emails" });
  retour(error ? "echec" : parti ? "envoye" : "enregistre", id);
}

export async function supprimerEmail(formData: FormData) {
  const supabase = await createClient();
  const { error } = await supabase.from("emails_prospection").delete().eq("id", champ(formData, "id")).eq("statut", "brouillon");
  retour(error ? "echec" : "supprime");
}

// Le numéro de la signature, mis d'un coup dans tous les brouillons à la place de [téléphone].
export async function remplirTelephone(formData: FormData) {
  const numero = champ(formData, "numero");
  if (!/^\+?[\d .]{10,20}$/.test(numero)) retour("numero");
  const supabase = await createClient();
  const { data } = await supabase
    .from("emails_prospection")
    .select("id, texte")
    .eq("statut", "brouillon")
    .like("texte", "%[téléphone]%");
  const reponses = await Promise.all(
    (data ?? []).map((m) =>
      supabase
        .from("emails_prospection")
        .update({ texte: (m.texte as string).replaceAll("[téléphone]", numero) })
        .eq("id", m.id)
        .eq("statut", "brouillon"),
    ),
  );
  retour(reponses.some((r) => r.error) ? "echec" : "numero_mis");
}

// La personne a répondu « non merci » : elle entre dans « Ne plus contacter ».
export async function nePlusEcrire(formData: FormData) {
  const supabase = await createClient();
  const { data: m } = await supabase.from("emails_prospection").select("id, email").eq("id", champ(formData, "id")).maybeSingle();
  if (!m) return retour("echec");
  const { data: deja } = await supabase.from("opposition").select("id").eq("email", m.email).limit(1);
  if (!deja?.length) {
    const { error } = await supabase.from("opposition").insert({ email: m.email, raison: "Réponse à un email de prospection" });
    if (error) retour("echec", m.id);
  }
  retour("oppose_note", m.id);
}
