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
  await changer(formData, { partage_le: maintenant(), attribue_a: null, attribue_le: null, retire_le: null });
}
export async function arreterPartage(formData: FormData) {
  await changer(formData, { partage_le: null, attribue_a: null, attribue_le: null });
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
  await changer(formData, { attribue_a: null, attribue_le: null });
}

// Un appelant (ou un admin) prend une entreprise libre de la liste partagée.
export async function prendre(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  if (!id) return;
  const supabase = await createClient();
  await supabase.rpc("prendre", { prospect_: id });
  revalider(id);
}
