import { Suspense } from "react";
import { connection } from "next/server";
import { Avis } from "@/components/avis";
import { Squelette } from "@/components/squelette";
import { bullesParProspect } from "@/lib/messages";
import { monProfil } from "@/lib/profil";
import type { Plan } from "@/lib/commissions";
import { type Registre, personneADemander } from "@/lib/fiche";
import { jourDeParis, jourParle, momentParle } from "@/lib/heure";
import { nomPropre } from "@/lib/recherches";
import type { Relais } from "@/lib/relais";
import { createClient } from "@/lib/supabase/server";
import { Dossiers, type Dossier } from "./dossiers";

export default function AConclurePage(props: PageProps<"/a-conclure">) {
  return (
    <div className="flex flex-1 flex-col">
      <main className="page">
        <Suspense fallback={<Squelette className="" />}>
          <Contenu searchParams={props.searchParams} />
        </Suspense>
        <Avis />
      </main>
    </div>
  );
}

type Ligne = Omit<Relais, "prospects"> & {
  prospects: { nom: string | null; telephone: string | null; ville: string | null; metier: string | null; registre: Registre | null } | null;
};

async function Contenu({ searchParams }: Pick<PageProps<"/a-conclure">, "searchParams">) {
  await connection();
  const { relais: choisi } = await searchParams;
  const profil = await monProfil();
  const admin = profil?.role === "admin";
  const supabase = await createClient();
  const [{ data, error }, { data: plans }, { data: equipe }] = await Promise.all([
    supabase.from("relais").select("*, prospects(nom, telephone, ville, metier, registre:donnees->registre)").order("cree_le"),
    admin ? supabase.from("plans").select("*").eq("actif", true).order("ordre") : Promise.resolve({ data: [] }),
    supabase.from("equipe").select("email, nom, role"),
  ]);
  if (error) return <p className="rounded-[20px] bg-danger-fond px-5 py-4 text-danger">Lecture impossible : {error.message}</p>;
  const lignes = (data ?? []) as unknown as Ligne[];
  const noms = new Map((equipe ?? []).map((m) => [m.email.toLowerCase(), (m.nom as string | null)?.split(" ")[0] ?? ""]));
  const stagiaires = new Set((equipe ?? []).filter((m) => m.role === "stagiaire").map((m) => m.email.toLowerCase()));
  const bulles = await bullesParProspect(lignes.map((r) => r.prospect_id));

  const dossiers: Dossier[] = lignes.map((r) => {
    const p = r.prospects;
    const entreprise = nomPropre(p?.nom) || "Entreprise";
    const par = noms.get(r.appelant_email.toLowerCase()) || nomPropre(r.appelant_email.split("@")[0]);
    const attente = Math.round((Date.parse(jourDeParis()) - Date.parse(jourDeParis(new Date(r.cree_le)))) / 86_400_000);
    return {
      id: r.id,
      prospectId: r.prospect_id,
      etape: r.etape,
      entreprise,
      qui: [personneADemander(p?.registre), [p?.metier, p?.ville && `à ${nomPropre(p.ville)}`].filter(Boolean).join(" ")].filter(Boolean).join(", "),
      telephone: p?.telephone ?? null,
      par,
      parStagiaire: stagiaires.has(r.appelant_email.toLowerCase()),
      transmis: jourParle(r.cree_le),
      retard: r.etape === "a_conclure" && attente >= 1 ? `Attend un appel depuis ${attente} jour${attente > 1 ? "s" : ""}` : null,
      pourquoi: r.pourquoi,
      dit: r.resume,
      convenu: r.convenu,
      creneau: r.creneau ? momentParle(r.creneau) : null,
      negocier: r.chaleur === "a_negocier",
      maj: jourParle(r.maj_le),
      nonLus: bulles.get(r.prospect_id)?.nonLus ?? 0,
    };
  });
  return (
    <Dossiers
      dossiers={dossiers}
      admin={admin}
      plans={((plans ?? []) as Plan[]).map((p) => ({
        id: p.id,
        nom: p.nom,
        prix_mensuel: Number(p.prix_mensuel),
        commission_premier_mois: Number(p.commission_premier_mois),
        commission_mensuelle: Number(p.commission_mensuelle),
      }))}
      choisi={typeof choisi === "string" ? choisi : null}
      aujourdhui={jourDeParis()}
    />
  );
}
