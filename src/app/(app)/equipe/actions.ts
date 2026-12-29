"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { envoyerEmail } from "@/lib/email";
import { jourDeParis } from "@/lib/heure";
import { messageConnexion } from "@/lib/message-connexion";
import { lireMontant, verifierPalier, verifierPlan, type Retour, type SaisiePlan } from "@/lib/montants";
import { monProfil, type Profil } from "@/lib/profil";
import { createClient } from "@/lib/supabase/server";

export type EtatAjout =
  | { statut: "vide" }
  | { statut: "ok"; email: string; role: Profil["role"] }
  | { statut: "erreur"; message: string };

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const RESERVE = "Seuls Jérémy et Kylian peuvent gérer les responsables.";
const RATE: Retour = { ok: false, message: "Rien n'a été enregistré. Recharge la page et réessaie." };

// Ajoute un appelant, un stagiaire ou un responsable. La table « equipe » n'accepte que les admins (RLS).
export async function ajouterMembre(_etat: EtatAjout, formData: FormData): Promise<EtatAjout> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const nom = String(formData.get("nom") ?? "").trim();
  const zone = String(formData.get("zone") ?? "").trim() || null;
  const fin_contrat = String(formData.get("fin_contrat") ?? "") || null;
  const choisi = formData.get("role");
  const role = choisi === "admin" || choisi === "stagiaire" ? choisi : "appelant";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { statut: "erreur", message: "Adresse email invalide." };
  if (!nom) return { statut: "erreur", message: "Indique son prénom." };
  // Responsable : il faut avoir retapé son email pour confirmer.
  if (role === "admin" && String(formData.get("confirmation_admin") ?? "").trim().toLowerCase() !== email) {
    return { statut: "erreur", message: "Pour ajouter un responsable, confirme en retapant exactement son email." };
  }

  const supabase = await createClient();
  if (role === "admin" && !(await estProprietaire(supabase))) return { statut: "erreur", message: RESERVE };
  const { error } = await supabase.from("equipe").insert({ email, nom, zone, role, fin_contrat: role === "admin" ? null : fin_contrat });
  if (error) {
    return {
      statut: "erreur",
      message: error.code === "23505" ? "Cette adresse fait déjà partie de l'équipe." : `Ajout impossible : ${error.message}`,
    };
  }
  revalidatePath("/equipe");
  revalidatePath("/argent");
  return { statut: "ok", email, role };
}

// Change un membre qui a encore ce rôle (par défaut : un appelant ou un stagiaire). Sans ligne rendue, la base n'a rien changé : on le dit.
async function modifierMembre(
  email: string,
  valeurs: Record<string, unknown>,
  message: string,
  roles: Profil["role"][] = ["appelant", "stagiaire"],
): Promise<Retour> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("equipe").update(valeurs).eq("email", String(email)).in("role", roles).select("email");
  if (error || !data?.length) return RATE;
  revalidatePath("/equipe");
  revalidatePath("/argent");
  return { ok: true, message };
}

// Seuls les propriétaires (equipe.proprietaire) nomment ou changent un responsable. La base le vérifie aussi :
// ici, c'est pour l'expliquer.
async function estProprietaire(supabase: Awaited<ReturnType<typeof createClient>>): Promise<boolean> {
  return (await supabase.rpc("est_proprietaire")).data === true;
}

// Personne ne touche à son propre accès : il reste donc toujours au moins le propriétaire qui agit.
async function refusResponsable(supabase: Awaited<ReturnType<typeof createClient>>, email: string): Promise<Retour | null> {
  if (!(await estProprietaire(supabase))) return { ok: false, message: RESERVE };
  const moi = await monProfil();
  if (!moi) return RATE;
  return moi.email === String(email).trim().toLowerCase()
    ? { ok: false, message: "Tu ne peux pas changer ton propre accès : demande à un autre responsable." }
    : null;
}

export async function changerZone(email: string, zone: string): Promise<Retour> {
  return modifierMembre(email, { zone: String(zone).trim() || null }, "Zone bien enregistrée.");
}

export async function changerNom(email: string, nom: string): Promise<Retour> {
  const propre = String(nom).trim().slice(0, 80);
  if (!propre) return { ok: false, message: "Écris son nom." };
  return modifierMembre(email, { nom: propre }, "Nom bien enregistré.");
}

// Un appelant devient responsable. Ses clients, sa cagnotte et ses messages sont rangés à son adresse : ils ne bougent pas.
// Sa fin de contrat est effacée : une date oubliée arrêterait ses commissions alors qu'il travaille encore avec nous.
export async function passerResponsable(email: string, confirmation: string): Promise<Retour> {
  if (String(confirmation).trim().toLowerCase() !== String(email)) {
    return { ok: false, message: "Pour confirmer, retape exactement son email." };
  }
  const supabase = await createClient();
  if (!(await estProprietaire(supabase))) return { ok: false, message: RESERVE };
  const { data: m, error } = await supabase.from("equipe").select("nom, actif, fin_contrat").eq("email", String(email)).maybeSingle();
  if (error || !m) return RATE;
  if (!m.actif) return { ok: false, message: "Son accès est coupé : rends-le-lui d'abord." };
  if (m.fin_contrat && m.fin_contrat < jourDeParis()) {
    return { ok: false, message: "Son contrat est terminé : change d'abord sa fin de contrat." };
  }
  return modifierMembre(email, { role: "admin", fin_contrat: null }, `${m.nom || email} est maintenant responsable.`);
}

// Un responsable nommé par erreur redevient appelant. Clients, cagnotte et messages ne bougent pas.
export async function repasserAppelant(email: string): Promise<Retour> {
  const refus = await refusResponsable(await createClient(), email);
  if (refus) return refus;
  return modifierMembre(email, { role: "appelant" }, "C'est fait : cette personne est de nouveau appelant.", ["admin"]);
}

// Un stagiaire reste après son stage, ou un appelant a été ajouté avec le mauvais rôle. La base refuse de passer
// stagiaire quelqu'un qui a déjà une cagnotte : il ne la verrait plus.
export async function changerStagiaire(email: string, stagiaire: boolean): Promise<Retour> {
  const [avant, apres] = stagiaire ? (["appelant", "stagiaire"] as const) : (["stagiaire", "appelant"] as const);
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("equipe")
    .update(stagiaire ? { role: apres } : { role: apres, fin_contrat: null })
    .eq("email", String(email))
    .eq("role", avant)
    .select("email");
  if (error?.code === "23514") return { ok: false, message: "Cette personne a déjà une cagnotte : elle ne peut pas devenir stagiaire." };
  if (error || !data?.length) return RATE;
  revalidatePath("/", "layout");
  return { ok: true, message: `C'est fait : cette personne est maintenant ${apres}.` };
}

// L'email qui explique comment entrer sur le site, pour une première connexion ou un mot de passe oublié.
export async function envoyerConnexion(email: string): Promise<Retour> {
  const supabase = await createClient();
  const { data: m } = await supabase
    .from("equipe")
    .select("email, nom")
    .eq("email", String(email))
    .neq("role", "admin")
    .eq("actif", true)
    .maybeSingle();
  if (!m) return RATE;
  const h = await headers();
  const origine = `${h.get("x-forwarded-proto") ?? "https"}://${h.get("x-forwarded-host") ?? h.get("host")}`;
  const nom = m.nom || m.email;
  const parti = await envoyerEmail({ a: m.email, nom, sujet: "Ton accès à Legend Web", texte: messageConnexion(nom, m.email, origine) });
  return parti
    ? { ok: true, message: `Email envoyé à ${nom}.` }
    : { ok: false, message: "L'email n'a pas pu partir. Réessaie dans un instant." };
}

export async function changerFinContrat(email: string, fin: string): Promise<Retour> {
  if (fin && !DATE.test(String(fin))) return { ok: false, message: "Cette date n'est pas valide." };
  return modifierMembre(email, { fin_contrat: fin || null }, "Fin de contrat bien enregistrée.");
}

export async function changerAcces(email: string, actif: boolean): Promise<Retour> {
  const supabase = await createClient();
  // Désactivé : il ne travaille plus avec nous à partir d'aujourd'hui, ce qui compte pour ses commissions.
  // Réactivé : une date de fin passée ne vaut plus.
  const { data, error } = await supabase.from("equipe").select("role, fin_contrat").eq("email", String(email)).maybeSingle();
  if (error || !data) return RATE;
  const refus = data.role === "admin" ? await refusResponsable(supabase, email) : null;
  if (refus) return refus;
  const valeurs: Record<string, unknown> = { actif: actif === true };
  const fin = data.fin_contrat as string | null;
  const jour = jourDeParis();
  if (!valeurs.actif && (!fin || fin > jour)) valeurs.fin_contrat = jour;
  if (valeurs.actif && fin && fin <= jour) valeurs.fin_contrat = null;
  return modifierMembre(email, valeurs, valeurs.actif ? "Accès réactivé." : "Accès désactivé.", [data.role]);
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
  revalidatePath("/argent");
  return { ok: true, message: `Plan « ${valeurs.nom} » bien ${id ? "enregistré" : "ajouté"}.` };
}

export async function supprimerPlan(id: string): Promise<Retour> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("plans").delete().eq("id", String(id)).select("nom");
  if (error || !data?.length) return RATE;
  revalidatePath("/equipe");
  revalidatePath("/argent");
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

// Le virement d'une demande est fait : la base note le versement et marque la demande payée d'un seul coup,
// donc deux confirmations en même temps ne donnent qu'un versement.
export async function virementFait(id: string): Promise<Retour> {
  const supabase = await createClient();
  const { data: appelant, error } = await supabase.rpc("noter_virement", { demande_: String(id) });
  if (error) return RATE;
  revalidatePath("/equipe");
  revalidatePath("/argent");
  if (!appelant) return { ok: false, message: "Cette demande n'est plus en attente : elle a déjà été traitée. Rien de plus n'a été noté." };
  revalidatePath(`/equipe/${encodeURIComponent(appelant)}`);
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
  revalidatePath("/argent");
  return { ok: true, message: `Bonus bien ${id ? "enregistré" : "ajouté"}.` };
}

export async function supprimerPalier(id: string): Promise<Retour> {
  const supabase = await createClient();
  if (!(await crediterBonusGagnes(supabase))) return RATE;
  const { data, error } = await supabase.from("paliers").delete().eq("id", String(id)).select("id");
  if (error || !data?.length) return RATE;
  revalidatePath("/equipe");
  revalidatePath("/argent");
  return { ok: true, message: "Bonus supprimé." };
}
