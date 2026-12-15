"use server";

import { revalidatePath } from "next/cache";
import { monProfil } from "@/lib/profil";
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

// Un appelant (ou un admin) prend une entreprise libre de la liste partagée. Renvoie ce qui s'est passé.
export async function prendre(_etat: string | null, formData: FormData): Promise<string | null> {
  const id = String(formData.get("id") ?? "");
  if (!id) return null;
  const supabase = await createClient();
  const { data: prise, error } = await supabase.rpc("prendre", { prospect_: id });
  revalider(id);
  if (error) return `Impossible : ${error.message}`;
  return prise
    ? "C'est fait : l'entreprise est à toi pendant 15 jours. Elle est dans tes appels du jour."
    : "Trop tard : quelqu'un d'autre vient de la prendre.";
}
