"use server";

import { revalidatePath } from "next/cache";
import { jourDeParis } from "@/lib/heure";
import { lireMontant, verifierPalier, verifierPlan, type Retour, type SaisiePlan } from "@/lib/montants";
import { createClient } from "@/lib/supabase/server";

export type EtatAjout =
  | { statut: "vide" }
  | { statut: "ok"; email: string; admin: boolean }
  | { statut: "erreur"; message: string };

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const RATE: Retour = { ok: false, message: "Rien n'a été enregistré. Recharge la page et réessaie." };

// Ajoute un appelant. La table « equipe » n'accepte que les admins (RLS).
export async function ajouterMembre(_etat: EtatAjout, formData: FormData): Promise<EtatAjout> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const nom = String(formData.get("nom") ?? "").trim();
  const zone = String(formData.get("zone") ?? "").trim() || null;
  const fin_contrat = String(formData.get("fin_contrat") ?? "") || null;
  const role = formData.get("role") === "admin" ? "admin" : "appelant";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { statut: "erreur", message: "Adresse email invalide." };
  if (!nom) return { statut: "erreur", message: "Indique son prénom." };
  // Un admin a accès à tout : il faut avoir retapé son email pour confirmer.
  if (role === "admin" && String(formData.get("confirmation_admin") ?? "").trim().toLowerCase() !== email) {
    return { statut: "erreur", message: "Pour ajouter un responsable, confirme en retapant exactement son email." };
  }

  const supabase = await createClient();
  const { error } = await supabase.from("equipe").insert({ email, nom, zone, role, fin_contrat: role === "appelant" ? fin_contrat : null });
  if (error) {
    return {
      statut: "erreur",
      message: error.code === "23505" ? "Cette adresse fait déjà partie de l'équipe." : `Ajout impossible : ${error.message}`,
    };
  }
  revalidatePath("/equipe");
  return { statut: "ok", email, admin: role === "admin" };
}

// Change un membre de l'équipe. Sans ligne rendue, la base n'a rien changé : on le dit.
async function modifierMembre(email: string, valeurs: Record<string, unknown>, message: string): Promise<Retour> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("equipe").update(valeurs).eq("email", String(email)).select("email");
  if (error || !data?.length) return RATE;
  revalidatePath("/equipe");
  return { ok: true, message };
}

export async function changerZone(email: string, zone: string): Promise<Retour> {
  return modifierMembre(email, { zone: String(zone).trim() || null }, "Zone bien enregistrée.");
}

export async function changerFinContrat(email: string, fin: string): Promise<Retour> {
  if (fin && !DATE.test(String(fin))) return { ok: false, message: "Cette date n'est pas valide." };
  return modifierMembre(email, { fin_contrat: fin || null }, "Fin de contrat bien enregistrée.");
}

export async function changerAcces(email: string, actif: boolean): Promise<Retour> {
  const supabase = await createClient();
  // Désactivé : il ne travaille plus avec nous à partir d'aujourd'hui, ce qui compte pour ses commissions.
  // Réactivé : une date de fin passée ne vaut plus.
  const { data, error } = await supabase.from("equipe").select("fin_contrat").eq("email", String(email)).maybeSingle();
  if (error || !data) return RATE;
  const valeurs: Record<string, unknown> = { actif: actif === true };
  const fin = data.fin_contrat as string | null;
  const jour = jourDeParis();
  if (!valeurs.actif && (!fin || fin > jour)) valeurs.fin_contrat = jour;
  if (valeurs.actif && fin && fin <= jour) valeurs.fin_contrat = null;
  return modifierMembre(email, valeurs, valeurs.actif ? "Accès réactivé." : "Accès désactivé.");
}

// Plans d'abonnement et leurs commissions. Un contrat signé garde sa propre copie des montants :
// ni une modification ni une suppression ici ne change ce qui est dû sur les clients déjà signés.
export async function enregistrerPlan(id: string | null, saisie: SaisiePlan): Promise<Retour> {
  const r = verifierPlan(saisie);
  if ("erreur" in r) return { ok: false, message: r.erreur };
  const { valeurs } = r;
  const supabase = await createClient();
  const { data: plans, error: lecture } = await supabase.from("plans").select("id, nom, ordre");
  if (lecture) return RATE;
  const memeNom = (nom: string) => nom.trim().toLowerCase() === valeurs.nom.toLowerCase();
  if ((plans ?? []).some((p) => p.id !== id && memeNom(p.nom))) {
    return { ok: false, message: `Il y a déjà un plan « ${valeurs.nom} » : modifie celui qui existe, ou choisis un autre nom.` };
  }
  const ordre = Math.max(0, ...(plans ?? []).map((p) => Number(p.ordre))) + 1;
  const { data, error } = id
    ? await supabase.from("plans").update(valeurs).eq("id", String(id)).select("id")
    : await supabase.from("plans").insert({ ...valeurs, ordre }).select("id");
  if (error || !data?.length) return RATE;
  revalidatePath("/equipe");
  return { ok: true, message: `Plan « ${valeurs.nom} » bien ${id ? "enregistré" : "ajouté"}.` };
}

export async function supprimerPlan(id: string): Promise<Retour> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("plans").delete().eq("id", String(id)).select("nom");
  if (error || !data?.length) return RATE;
  revalidatePath("/equipe");
  return { ok: true, message: `Plan « ${data[0].nom} » supprimé.` };
}

export async function resilierContrat(id: string, appelant: string): Promise<Retour> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("contrats")
    .update({ resilie_le: jourDeParis() })
    .eq("id", String(id))
    .is("resilie_le", null)
    .select("id");
  if (error || !data?.length) return RATE;
  revalidatePath(`/equipe/${encodeURIComponent(appelant)}`);
  return { ok: true, message: "Résiliation bien enregistrée." };
}

export async function ajouterVersement(
  appelant: string,
  saisie: { montant: string; verse_le: string; note: string },
): Promise<Retour> {
  const montant = lireMontant(saisie?.montant);
  if (!montant) return { ok: false, message: "Écris un montant plus grand que 0." };
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("versements")
    .insert({
      appelant_email: String(appelant),
      montant,
      verse_le: DATE.test(String(saisie.verse_le)) ? saisie.verse_le : jourDeParis(),
      note: String(saisie.note ?? "").trim() || null,
    })
    .select("id");
  if (error || !data?.length) return RATE;
  revalidatePath(`/equipe/${encodeURIComponent(appelant)}`);
  return { ok: true, message: "Versement bien noté." };
}

// Le virement d'une demande est fait : on l'enregistre comme versement.
export async function virementFait(id: string): Promise<Retour> {
  const supabase = await createClient();
  const { data: d } = await supabase.from("demandes_versement").select("*").eq("id", String(id)).eq("statut", "en_attente").maybeSingle();
  if (!d) return { ok: false, message: "Cette demande n'est plus en attente. Recharge la page." };
  const { data: v } = await supabase
    .from("versements")
    .insert({ appelant_email: d.appelant_email, montant: d.montant, note: `Facture ${d.numero}` })
    .select("id")
    .single();
  // Versement pas enregistré : la demande reste en attente.
  if (!v) return RATE;
  const { data: maj, error } = await supabase
    .from("demandes_versement")
    .update({ statut: "payee", versement_id: v.id, traitee_le: new Date().toISOString() })
    .eq("id", d.id)
    .select("id");
  revalidatePath("/equipe");
  revalidatePath(`/equipe/${encodeURIComponent(d.appelant_email)}`);
  if (error || !maj?.length) {
    return { ok: false, message: "Le versement est noté, mais la demande est restée en attente. Ne clique pas une deuxième fois : note-le et préviens l'autre responsable." };
  }
  return { ok: true, message: "Virement bien noté." };
}

// Paliers de bonus : à N clients validés, X € de bonus (une seule fois par appelant).
// Un bonus gagné n'est écrit dans la cagnotte qu'à son affichage : avant de changer ou de supprimer un palier,
// on crédite donc tous ceux qui l'ont déjà atteint. Si ça échoue, on ne change rien.
async function crediterBonusGagnes(supabase: Awaited<ReturnType<typeof createClient>>): Promise<boolean> {
  const { data, error } = await supabase.from("contrats").select("appelant_email");
  if (error) return false;
  const appelants = [...new Set((data ?? []).map((c) => String(c.appelant_email).trim().toLowerCase()))];
  const retours = await Promise.all(appelants.map((a) => supabase.rpc("crediter_bonus", { appelant_: a })));
  return retours.every((r) => !r.error);
}

export async function enregistrerPalier(id: string | null, saisie: { clients: string; bonus: string }): Promise<Retour> {
  const r = verifierPalier(saisie);
  if ("erreur" in r) return { ok: false, message: r.erreur };
  const supabase = await createClient();
  if (id && !(await crediterBonusGagnes(supabase))) return RATE;
  const { data, error } = id
    ? await supabase.from("paliers").update(r.valeurs).eq("id", String(id)).select("id")
    : await supabase.from("paliers").insert(r.valeurs).select("id");
  if (error?.code === "23505") {
    return { ok: false, message: `Il y a déjà un bonus à ${r.valeurs.clients} clients : modifie celui qui existe.` };
  }
  if (error || !data?.length) return RATE;
  revalidatePath("/equipe");
  return { ok: true, message: `Bonus bien ${id ? "enregistré" : "ajouté"}.` };
}

export async function supprimerPalier(id: string): Promise<Retour> {
  const supabase = await createClient();
  if (!(await crediterBonusGagnes(supabase))) return RATE;
  const { data, error } = await supabase.from("paliers").delete().eq("id", String(id)).select("id");
  if (error || !data?.length) return RATE;
  revalidatePath("/equipe");
  return { ok: true, message: "Bonus supprimé." };
}
