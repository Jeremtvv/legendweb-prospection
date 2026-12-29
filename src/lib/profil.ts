import { cache } from "react";
import { createClient } from "@/lib/supabase/server";

export type Profil = {
  email: string;
  nom: string;
  role: "admin" | "appelant" | "stagiaire";
  zone: string | null;
  fin_contrat: string | null; // AAAA-MM-JJ
};

// La ligne « equipe » de la personne connectée (lue une fois par requête).
// Un responsable sans accès complet voit le site comme un appelant : même règle que est_admin() dans la base.
export const monProfil = cache(async (): Promise<Profil | null> => {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  const email = ((auth?.claims?.email as string | undefined) ?? "").toLowerCase();
  if (!email) return null;
  const { data } = await supabase.from("equipe").select("email, nom, role, zone, fin_contrat, proprietaire, acces_complet").eq("email", email).maybeSingle();
  if (!data) return null;
  const { proprietaire, acces_complet, ...profil } = data;
  const limite = profil.role === "admin" && !proprietaire && !acces_complet;
  return { ...profil, role: limite ? "appelant" : (profil.role as Profil["role"]) };
});


const simple = (t: string) =>
  t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

// La zone d'un appelant ou d'un stagiaire : villes, départements (nom ou numéro), séparés par des virgules.
// Exemple : « Bordeaux, Mérignac » ou « 33 » ou « Gironde ».
export function dansLaZone(
  zone: string | null | undefined,
  commune: { nom: string; departement?: string; departementNom?: string },
) {
  if (!zone?.trim()) return true;
  const voulus = zone.split(/[,;]/).map(simple).filter(Boolean);
  const candidats = [commune.nom, commune.departement, commune.departementNom]
    .filter((x): x is string => !!x)
    .map(simple);
  return voulus.some((v) => candidats.includes(v));
}
