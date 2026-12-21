"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { eur } from "@/lib/commissions";
import { jourDeParis } from "@/lib/heure";
import { prevenirAppelant } from "@/lib/notifications";
import { nomPropre } from "@/lib/recherches";
import { monProfil } from "@/lib/profil";
import { createClient } from "@/lib/supabase/server";

function revalider(prospectId: string) {
  revalidatePath("/a-conclure");
  revalidatePath(`/prospects/${prospectId}`);
}

// Conclu ou perdu : réservé aux admins (la base le vérifie aussi).
export async function avancerRelais(formData: FormData) {
  if ((await monProfil())?.role !== "admin") return;
  const id = String(formData.get("id") ?? "");
  const etape = String(formData.get("etape") ?? "");
  if (etape !== "conclu" && etape !== "perdu") return;
  const supabase = await createClient();
  const { data: r } = await supabase.from("relais").select("prospect_id").eq("id", id).single();
  if (!r) return;
  await supabase.from("relais").update({ etape, maj_le: new Date().toISOString() }).eq("id", id);
  await supabase.rpc("noter_appel", { prospect_: r.prospect_id, resultat_: etape, note_: String(formData.get("note") ?? "") });
  revalider(r.prospect_id);
}

// Signé : crée le contrat au nom de l'appelant qui a trouvé le client (sa commission).
export async function signerRelais(formData: FormData) {
  if ((await monProfil())?.role !== "admin") return;
  const id = String(formData.get("id") ?? "");
  const supabase = await createClient();
  const [{ data: r }, { data: plan }] = await Promise.all([
    supabase.from("relais").select("*").eq("id", id).single(),
    supabase.from("plans").select("*").eq("id", String(formData.get("plan") ?? "")).single(),
  ]);
  if (!r || !plan || r.etape === "signe") return;
  const signe = String(formData.get("signe_le") ?? "");
  const { data: contrat, error } = await supabase
    .from("contrats")
    .insert({
      prospect_id: r.prospect_id,
      appelant_email: r.appelant_email,
      plan_id: plan.id,
      plan_nom: plan.nom,
      commission_premier_mois: plan.commission_premier_mois,
      commission_mensuelle: plan.commission_mensuelle,
      signe_le: /^\d{4}-\d{2}-\d{2}$/.test(signe) ? signe : jourDeParis(),
    })
    .select("id")
    .single();
  // Un client a déjà un contrat en cours : on ne marque rien de plus.
  if (error || !contrat) {
    redirect(`/a-conclure?echec=${error?.code === "23505" ? "contrat" : "autre"}`);
  }
  await supabase
    .from("relais")
    .update({ etape: "signe", contrat_id: contrat.id, maj_le: new Date().toISOString() })
    .eq("id", id);
  await supabase.rpc("noter_appel", { prospect_: r.prospect_id, resultat_: "client", note_: `Signé : plan ${plan.nom}` });
  const { data: p } = await supabase.from("prospects").select("nom").eq("id", r.prospect_id).maybeSingle();
  const nom = nomPropre(p?.nom) || "Ton prospect";
  await prevenirAppelant(
    r.appelant_email,
    `${nom} a signé !`,
    `Bravo, ${nom} a signé (${plan.nom}). Ta première commission de ${eur(Number(plan.commission_premier_mois))} arrive dans ta cagnotte 14 jours après la signature.`,
    "/gains",
  );
  revalider(r.prospect_id);
  revalidatePath(`/equipe/${encodeURIComponent(r.appelant_email)}`);
}
