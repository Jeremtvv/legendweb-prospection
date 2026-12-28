"use server";

import { revalidatePath } from "next/cache";
import { RAYONS_KM, TAILLES, trouverMetier } from "@/lib/metiers";
import { type Bilan, codesCommune } from "@/lib/recherches";
import { dansLaZone, monProfil } from "@/lib/profil";
import { signaler } from "@/lib/signaler";
import { createClient } from "@/lib/supabase/server";

// Recherches déjà faites pour un métier dans la commune choisie.
export type DejaCherche = {
  metier: string;
  recherches: {
    id: string;
    cree_le: string;
    auteur_email: string | null;
    rayon_km: number;
    statut: string;
    bilan?: Bilan;
  }[];
  // Entreprises de ce métier déjà connues dans la commune (trouvées par n'importe quelle recherche,
  // y compris une recherche voisine avec un rayon).
  connues: number;
};

export type EtatRecherche =
  | { statut: "vide" }
  | { statut: "ok"; nombre: number }
  | { statut: "deja"; ville: string; deja: DejaCherche[]; nombre: number }
  | { statut: "erreur"; message: string };

// Une ligne par métier choisi : chaque couple métier + zone garde sa propre mémoire.
export async function creerRecherches(
  _etat: EtatRecherche,
  formData: FormData,
): Promise<EtatRecherche> {
  let metiers = formData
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
  let zone: { nom: string; code: string; codePostal?: string; departement?: string; departementNom?: string };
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

  // Un appelant ne cherche que dans la zone que les admins lui ont attribuée.
  const profil = await monProfil();
  if (profil?.role === "appelant" && !dansLaZone(profil.zone, zone)) {
    return { statut: "erreur", message: `Ta zone est « ${profil.zone} » : choisis une ville de cette zone.` };
  }

  const supabase = await createClient();

  // Alerte « déjà cherché » : sauf si on a choisi de relancer quand même (mode « tous ») ou de ne
  // lancer que les métiers pas encore cherchés ici (mode « nouveaux »).
  const mode = String(formData.get("mode") ?? "");
  if (mode !== "tous") {
    let deja: DejaCherche[];
    try {
      deja = await dejaCherche(
        supabase,
        metiers.map((m) => m.nom),
        zone.code,
      );
    } catch (e) {
      return { statut: "erreur", message: `Vérification impossible : ${(e as Error).message}` };
    }
    if (mode === "nouveaux") {
      const exclus = new Set(deja.map((d) => d.metier));
      metiers = metiers.filter((m) => !exclus.has(m.nom));
      if (metiers.length === 0) {
        return { statut: "erreur", message: "Tous ces métiers ont déjà été cherchés dans cette ville." };
      }
    } else if (deja.length > 0) {
      return { statut: "deja", ville: zone.nom, deja, nombre: metiers.length };
    }
  }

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

  signaler("recherche_lancee", {
    cible: `${metiers.length === 1 ? metiers[0].nom : `${metiers.length} métiers`} à ${zone.nom}`,
    chemin: "/recherches",
  });
  revalidatePath("/recherches");
  return { statut: "ok", nombre: metiers.length };
}

type Client = Awaited<ReturnType<typeof createClient>>;

async function dejaCherche(supabase: Client, noms: string[], code: string): Promise<DejaCherche[]> {
  const { data: anciennes, error } = await supabase
    .from("recherches")
    .select("id, metier, cree_le, auteur_email, rayon_km, statut")
    .eq("code_insee", code)
    .in("metier", noms)
    .order("cree_le", { ascending: false });
  if (error) throw error;

  const ids = (anciennes ?? []).map((r) => r.id);
  const [bilans, comptes] = await Promise.all([
    ids.length
      ? supabase.from("bilan_recherches").select("*").in("recherche_id", ids)
      : Promise.resolve({ data: [] as Bilan[], error: null }),
    Promise.all(
      noms.map((nom) =>
        supabase
          .from("prospects")
          .select("id", { count: "exact", head: true })
          .eq("metier", nom)
          .in("code_insee", codesCommune(code)),
      ),
    ),
  ]);
  if (bilans.error) throw bilans.error;
  const parId = new Map((bilans.data as Bilan[]).map((b) => [b.recherche_id, b]));

  return noms
    .map((nom, i) => ({
      metier: nom,
      recherches: (anciennes ?? [])
        .filter((r) => r.metier === nom)
        .map((r) => ({ ...r, bilan: parId.get(r.id) })),
      connues: comptes[i].count ?? 0,
    }))
    .filter((d) => d.recherches.length > 0 || d.connues > 0);
}
