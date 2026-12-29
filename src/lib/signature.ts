import { eur } from "@/lib/commissions";
import { jourDeParis } from "@/lib/heure";
import { prevenirAppelant } from "@/lib/notifications";
import { nomPropre } from "@/lib/recherches";
import { createClient } from "@/lib/supabase/server";

type Signature = { prospectId: string; appelant: string; planId: string; signeLe: string; auteur: string };

// Un client a signé : contrat au nom de l'appelant (sa commission), statut « client », et l'appelant est prévenu.
// Seuls les responsables y arrivent : la base refuse les autres. Rend le code de l'erreur, ou null.
export async function enregistrerSignature(s: Signature): Promise<"contrat" | "autre" | null> {
  const supabase = await createClient();
  const [{ data: plan }, { data: p }] = await Promise.all([
    supabase.from("plans").select("*").eq("id", s.planId).maybeSingle(),
    supabase.from("prospects").select("nom, statut").eq("id", s.prospectId).maybeSingle(),
  ]);
  if (!plan || !p || !s.appelant || p.statut === "ne_plus_contacter") return "autre";
  const { data: contrat, error } = await supabase
    .from("contrats")
    .insert({
      prospect_id: s.prospectId,
      appelant_email: s.appelant,
      plan_id: plan.id,
      plan_nom: plan.nom,
      commission_premier_mois: plan.commission_premier_mois,
      commission_mensuelle: plan.commission_mensuelle,
      signe_le: /^\d{4}-\d{2}-\d{2}$/.test(s.signeLe) ? s.signeLe : jourDeParis(),
    })
    .select("id, par_stagiaire")
    .single();
  // Un client a déjà un contrat en cours : on ne marque rien de plus.
  if (error || !contrat) return error?.code === "23505" ? "contrat" : "autre";

  await supabase
    .from("relais")
    .update({ etape: "signe", contrat_id: contrat.id, maj_le: new Date().toISOString() })
    .eq("prospect_id", s.prospectId);
  if (p.statut !== "client") {
    await supabase.rpc("noter_appel", { prospect_: s.prospectId, resultat_: "client", note_: `Signé : plan ${plan.nom}` });
  }

  const nom = nomPropre(p.nom) || "Ton prospect";
  // Un stagiaire est félicité, sans un mot sur l'argent : la base a mis sa commission à zéro.
  const texte = contrat.par_stagiaire
    ? `Bravo, ${nom} a signé ! C'est toi qui l'avais trouvé.`
    : `Bravo, ${nom} a signé (${plan.nom}) ! Ta première commission de ${eur(Number(plan.commission_premier_mois))} arrive dans ta cagnotte 14 jours après la signature.`;
  // Un message sur le site, et un email dès que l'envoi est branché.
  await supabase.from("messages").insert({ appelant_email: s.appelant, auteur_email: s.auteur, de_admin: true, texte });
  await prevenirAppelant(s.appelant, `${nom} a signé !`, texte, contrat.par_stagiaire ? "/a-conclure" : "/gains");
  return null;
}
