import Link from "next/link";
import { Suspense } from "react";
import { Squelette } from "@/components/squelette";
import { connection } from "next/server";
import { type Coordonnees, VueCagnotte } from "@/components/vue-cagnotte";
import { type Contrat, type Demande, type Versement, cagnotte, eur, avecFin } from "@/lib/commissions";
import { chargerBonus } from "@/lib/bonus";
import { createClient } from "@/lib/supabase/server";

// Aperçu, pour les admins, de ce que voit un appelant (ou un appelant de démonstration).
export default function ApercuPage(props: PageProps<"/equipe/apercu">) {
  return (
    <div className="flex flex-1 flex-col">
      <main className="mx-auto w-full max-w-5xl flex-1 p-6 md:p-10">
        <Suspense fallback={<Squelette className="" />}>
          <Apercu searchParams={props.searchParams} />
        </Suspense>
      </main>
    </div>
  );
}

const ilYa = (jours: number) => new Date(Date.now() - jours * 86_400_000).toISOString().slice(0, 10);

function demo() {
  const contrat = (nom: string, plan: string, premier: number, mensuel: number, jours: number): Contrat => ({
    id: nom,
    prospect_id: "",
    appelant_email: "demo",
    plan_nom: plan,
    commission_premier_mois: premier,
    commission_mensuelle: mensuel,
    signe_le: ilYa(jours),
    resilie_le: null,
    prospects: { nom },
  });
  const c = [
    contrat("Plomberie Dupont", "Essentiel", 50, 10, 95),
    contrat("Garage Martin", "Pro", 120, 25, 40),
    contrat("Coiffure Léa", "Essentiel", 50, 10, 5),
  ];
  const v: Versement[] = [{ id: "v1", appelant_email: "demo", montant: 50, verse_le: ilYa(60), note: null }];
  const d: Demande[] = [
    {
      id: "d1",
      appelant_email: "demo",
      montant: 50,
      numero: "1234-2026-001",
      statut: "payee",
      cree_le: ilYa(62),
      traitee_le: ilYa(60),
      facture: {} as Demande["facture"],
    },
  ];
  const f: Coordonnees = { nom_legal: "Paul Exemple", siret: "12345678900012", adresse: "1 rue de l'Exemple, 33000 Bordeaux", iban: "FR76 •••• •••• 1234" };
  return { nom: "Paul (démonstration)", c, v, d, f };
}

async function Apercu({ searchParams }: Pick<PageProps<"/equipe/apercu">, "searchParams">) {
  await connection();
  const qui = String((await searchParams).qui ?? "demo").toLowerCase();
  const supabase = await createClient();
  const { data: appelants } = await supabase.from("equipe").select("email, nom").eq("role", "appelant").order("nom");

  let vue: { nom: string; c: Contrat[]; v: Versement[]; d: Demande[]; f: Coordonnees } = demo();
  if (qui !== "demo") {
    const [membre, contrats, versements, demandes, fact] = await Promise.all([
      supabase.from("equipe").select("nom, fin_contrat").eq("email", qui).maybeSingle(),
      supabase.from("contrats").select("*, prospects(nom)").ilike("appelant_email", qui).order("signe_le", { ascending: false }),
      supabase.from("versements").select("*").ilike("appelant_email", qui),
      supabase.from("demandes_versement").select("*").ilike("appelant_email", qui).order("cree_le", { ascending: false }),
      supabase.from("facturation").select("*").eq("email", qui).maybeSingle(),
    ]);
    vue = {
      nom: (membre.data?.nom as string) ?? qui,
      c: avecFin(contrats.data as Contrat[] | null, membre.data?.fin_contrat),
      v: (versements.data ?? []) as Versement[],
      d: (demandes.data ?? []) as Demande[],
      f: fact.data as Coordonnees,
    };
  }
  // Démo : les vrais paliers, sans bonus encore obtenu (2 clients validés sur 3).
  const { bonus, paliers } = qui === "demo" ? { bonus: [], paliers: (await chargerBonus("")).paliers } : await chargerBonus(qui);
  const k = cagnotte(vue.c, vue.v, vue.d, bonus);

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-300 bg-amber-50 px-5 py-4 text-amber-900">
        <p className="text-sm">
          <span className="font-semibold">Aperçu</span> de ce que voit {vue.nom}, en lecture seule.
          Son menu : Tableau de bord, Appeler (appels du jour, à rappeler, à prendre, mes transmis, messages), Trouver, Ma cagnotte et Guides.
        </p>
        <form className="flex items-center gap-2 text-sm">
          <select name="qui" defaultValue={qui} className="rounded-lg border border-amber-300 bg-transparent px-2 py-1">
            <option value="demo">Appelant de démonstration</option>
            {(appelants ?? []).map((a) => (
              <option key={a.email} value={a.email}>
                {a.nom}
              </option>
            ))}
          </select>
          <button type="submit" className="rounded-lg border border-amber-300 px-3 py-1">
            Voir
          </button>
          <Link href="/equipe" className="underline">
            Revenir
          </Link>
        </form>
      </div>

      <h2 className="mt-8 text-sm font-medium text-neutral-500">Sur son accueil</h2>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-emerald-300 p-5">
        <span>
          <span className="block text-sm text-neutral-600">Ma cagnotte, disponible maintenant</span>
          <span className="block text-3xl font-semibold text-emerald-700">{eur(k.disponible)}</span>
          <span className="block text-sm text-neutral-500">
            {k.actifs} client{k.actifs > 1 ? "s" : ""} abonné{k.actifs > 1 ? "s" : ""} · {eur(k.acquis)} gagnés au total
          </span>
        </span>
        <span className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-medium text-white">Retirer</span>
      </div>

      <h2 className="mt-10 text-sm font-medium text-neutral-500">Sa page « Ma cagnotte »</h2>
      <h1 className="mt-2 text-2xl font-semibold">Ma cagnotte</h1>
      <VueCagnotte c={vue.c} v={vue.v} d={vue.d} f={vue.f} bonus={bonus} paliers={paliers} lectureSeule />
    </>
  );
}
