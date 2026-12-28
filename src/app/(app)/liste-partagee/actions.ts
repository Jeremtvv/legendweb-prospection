"use server";

import { revalidatePath } from "next/cache";
import { monProfil } from "@/lib/profil";
import type { Retour } from "@/lib/montants";
import { createClient } from "@/lib/supabase/server";

function revalider(id: string) {
  for (const p of ["/tableau-de-bord", "/appels", "/appels/mode", "/liste-partagee", "/prospects", `/prospects/${id}`]) revalidatePath(p);
}

// Les actions des admins sur un prospect (la base les refuse aussi aux appelants).
async function changer(formData: FormData, champs: Record<string, string | null>) {
  if ((await monProfil())?.role !== "admin") return;
  const id = String(formData.get("id") ?? "");
  if (!id) return;
  const supabase = await createClient();
  await supabase.from("prospects").update(champs).eq("id", id);
  revalider(id);
}

// Plus personne ne suit l'entreprise.
const LIBRE = { attribue_a: null, attribue_le: null, reserve_a: null, reserve_jusqu_au: null };

const maintenant = () => new Date().toISOString();

// Liste du jour : retirer une entreprise qu'on ne veut pas appeler, ou la remettre.
export async function retirerDuJour(formData: FormData) {
  await changer(formData, { retire_le: maintenant() });
}
export async function remettreDuJour(formData: FormData) {
  await changer(formData, { retire_le: null });
}

// Liste partagée : y mettre une entreprise (libre, à prendre par un appelant), ou l'en sortir.
export async function partager(formData: FormData) {
  await changer(formData, { partage_le: maintenant(), ...LIBRE, retire_le: null });
}
export async function arreterPartage(formData: FormData) {
  await changer(formData, { partage_le: null, ...LIBRE });
}

// Attribuer à une personne de l'équipe, ou rendre l'entreprise libre.
export async function attribuer(formData: FormData) {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  if (!email) return;
  const supabase = await createClient();
  const { data: membre } = await supabase.from("equipe").select("email").eq("email", email).maybeSingle();
  if (!membre) return;
  await changer(formData, { attribue_a: email, attribue_le: maintenant(), partage_le: maintenant(), retire_le: null });
}
export async function liberer(formData: FormData) {
  await changer(formData, LIBRE);
}

// Prendre plusieurs entreprises d'un coup : la base décide pour chacune (la première personne arrivée gagne).
export async function prendrePlusieurs(ids: string[]): Promise<Retour> {
  const choisis = [...new Set(ids.map(String))].slice(0, 100);
  if (!choisis.length) return { ok: false, message: "Choisis au moins une entreprise." };
  const supabase = await createClient();
  let prises = 0;
  let echec = "";
  for (const id of choisis) {
    const { data, error } = await supabase.rpc("prendre", { prospect_: id });
    if (error) echec = error.message;
    else if (data) prises++;
  }
  revalider(choisis[0]);
  if (!prises) return { ok: false, message: echec ? `Impossible : ${echec}` : "Trop tard : quelqu'un d'autre vient de les prendre." };
  const manque = choisis.length - prises;
  return {
    ok: true,
    message: `${prises} entreprise${prises > 1 ? "s ajoutées" : " ajoutée"}, à toi pendant 15 jours.${manque ? ` ${manque} déjà prise${manque > 1 ? "s" : ""} par quelqu'un d'autre.` : ""}`,
  };
}
