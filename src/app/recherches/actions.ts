"use server";

import { revalidatePath } from "next/cache";
import { RAYONS_KM, TAILLES, trouverMetier } from "@/lib/metiers";
import { createClient } from "@/lib/supabase/server";

export type EtatRecherche =
  | { statut: "vide" }
  | { statut: "ok"; nombre: number }
  | { statut: "erreur"; message: string };

// Une ligne par métier choisi : chaque couple métier + zone garde sa propre mémoire.
export async function creerRecherches(
  _etat: EtatRecherche,
  formData: FormData,
): Promise<EtatRecherche> {
  const metiers = formData
    .getAll("metier")
    .map(String)
    .map(trouverMetier)
    .filter((m) => m !== undefined);
  const commune = String(formData.get("commune") ?? "");
  const rayon = Number(formData.get("rayon") ?? 0);
  const taille = String(formData.get("taille") ?? "toutes");

  if (metiers.length === 0) {
    return { statut: "erreur", message: "Choisis au moins un métier." };
  }
  let zone: { nom: string; code: string; codePostal?: string; departement?: string };
  try {
    zone = JSON.parse(commune);
    if (!zone?.nom || !/^[0-9AB]{5}$/.test(zone.code)) throw new Error();
  } catch {
    return { statut: "erreur", message: "Choisis une ville dans la liste proposée." };
  }
  if (!(RAYONS_KM as readonly number[]).includes(rayon)) {
    return { statut: "erreur", message: "Rayon invalide." };
  }
  if (!TAILLES.some((t) => t.id === taille)) {
    return { statut: "erreur", message: "Taille invalide." };
  }

  const supabase = await createClient();
  const { error } = await supabase.from("recherches").insert(
    metiers.map((m) => ({
      metier: m.nom,
      niche: m.niche,
      codes_naf: m.naf,
      ville: zone.nom,
      code_insee: zone.code,
      code_postal: zone.codePostal ?? null,
      departement: zone.departement ?? null,
      rayon_km: rayon,
      taille,
    })),
  );
  if (error) return { statut: "erreur", message: `Enregistrement impossible : ${error.message}` };

  revalidatePath("/recherches");
  return { statut: "ok", nombre: metiers.length };
}
