"use server";

import { revalidatePath } from "next/cache";
import type { Retour } from "@/lib/montants";
import { prevenirAppelant, prevenirResponsables } from "@/lib/notifications";
import { monProfil } from "@/lib/profil";
import { createClient } from "@/lib/supabase/server";

export type SaisieMission = { pour: string; titre: string; consigne: string; pour_le: string };

const RATE: Retour = { ok: false, message: "Rien n'a été enregistré. Recharge la page et réessaie." };
const REFUSE: Retour = { ok: false, message: "Seuls les responsables donnent des missions." };

const estResponsable = async () => (await monProfil())?.role === "admin";

function revalider() {
  // La pastille du menu et l'accueil comptent aussi les missions.
  revalidatePath("/", "layout");
}

function lire(s: SaisieMission) {
  const titre = String(s?.titre ?? "").trim().slice(0, 120);
  const pour_le = String(s?.pour_le ?? "");
  if (!titre) return { erreur: "Écris ce qu'il y a à faire." };
  if (pour_le && !/^\d{4}-\d{2}-\d{2}$/.test(pour_le)) return { erreur: "Cette date n'est pas valide." };
  return {
    valeurs: {
      pour_email: String(s.pour ?? "").toLowerCase(),
      titre,
      consigne: String(s.consigne ?? "").trim().slice(0, 4000) || null,
      pour_le: pour_le || null,
    },
  };
}

// La base vérifie aussi : seul un responsable écrit ici, et seulement pour un stagiaire.
export async function donnerMission(saisie: SaisieMission): Promise<Retour> {
  if (!(await estResponsable())) return REFUSE;
  const r = lire(saisie);
  if ("erreur" in r) return { ok: false, message: r.erreur! };
  const supabase = await createClient();
  const { error } = await supabase.from("missions").insert(r.valeurs);
  if (error) return RATE;
  const { pour_email, titre, consigne } = r.valeurs;
  await prevenirAppelant(pour_email, "Tu as une nouvelle mission", [titre, consigne].filter(Boolean).join("\n\n"), "/missions");
  revalider();
  return { ok: true, message: "Mission donnée." };
}

export async function modifierMission(id: string, saisie: SaisieMission): Promise<Retour> {
  if (!(await estResponsable())) return REFUSE;
  const r = lire(saisie);
  if ("erreur" in r) return { ok: false, message: r.erreur! };
  const supabase = await createClient();
  const { data, error } = await supabase.from("missions").update(r.valeurs).eq("id", String(id)).select("id");
  if (error || !data?.length) return RATE;
  revalider();
  return { ok: true, message: "Mission modifiée." };
}

export async function supprimerMission(id: string): Promise<Retour> {
  if (!(await estResponsable())) return REFUSE;
  const supabase = await createClient();
  const { data, error } = await supabase.from("missions").delete().eq("id", String(id)).select("id");
  if (error || !data?.length) return RATE;
  revalider();
  return { ok: true, message: "Mission supprimée." };
}

// Le stagiaire rend une mission, ou la rouvre. La base ne lui laisse toucher que les siennes.
export async function rendreMission(id: string, faite: boolean, retour: string): Promise<Retour> {
  const profil = await monProfil();
  if (!profil) return RATE;
  const mot = String(retour ?? "").trim().slice(0, 2000);
  const supabase = await createClient();
  const { data: m } = await supabase.from("missions").select("titre").eq("id", String(id)).maybeSingle();
  const { error } = await supabase.rpc("rendre_mission", { mission_: String(id), faite_: faite === true, retour_: mot });
  if (error || !m) return RATE;
  if (faite) await prevenirResponsables(`${profil.nom} a terminé une mission`, [m.titre, mot].filter(Boolean).join("\n\n"), "/missions");
  revalider();
  return { ok: true, message: faite ? "Bravo, c'est noté." : "Mission rouverte." };
}
