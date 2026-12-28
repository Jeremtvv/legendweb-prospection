import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { Avis } from "@/components/avis";
import { DemandesEnAttente } from "@/components/demandes";
import { Squelette } from "@/components/squelette";
import type { Demande, Palier, Plan } from "@/lib/commissions";
import { createClient } from "@/lib/supabase/server";
import { ListePaliers, ListePlans } from "./reglages";

export default function ArgentPage() {
  return (
    <div className="flex flex-1 flex-col">
      <main className="page">
        <Suspense fallback={<Squelette className="" />}>
          <Contenu />
        </Suspense>
        <Avis />
      </main>
    </div>
  );
}

const erreurLecture = (quoi: string) => (
  <p role="alert" className="w-full rounded-[20px] bg-danger-fond px-5 py-4 text-danger">
    {quoi} : la lecture n&apos;a pas marché. Recharge la page.
  </p>
);

async function Contenu() {
  await connection();
  const supabase = await createClient();
  const [attente, equipe, plans, paliers] = await Promise.all([
    supabase.from("demandes_versement").select("*").eq("statut", "en_attente").order("cree_le"),
    supabase.from("equipe").select("email, nom"),
    supabase.from("plans").select("*").order("ordre").order("cree_le"),
    supabase.from("paliers").select("id, clients, bonus").order("clients"),
  ]);
  const demandes = (attente.data ?? []) as Demande[];
  const noms = new Map((equipe.data ?? []).map((m) => [m.email.toLowerCase(), m.nom as string]));
  const n = demandes.length;
  return (
    <>
      {attente.error ? (
        erreurLecture("Virements à faire")
      ) : n ? (
        <>
          <div className="flex flex-col gap-2.5">
            <h1>{n > 1 ? `${n} virements t'attendent` : "1 virement t'attend"}</h1>
            <p className="text-lg text-doux">Un virement ne peut être noté qu&apos;une seule fois, même si vous êtes deux à cliquer.</p>
          </div>
          <DemandesEnAttente demandes={demandes} avecNom={noms} />
        </>
      ) : (
        <section className="carte-verte">
          <h1>Aucun virement à faire</h1>
          <p className="max-w-[640px] text-xl leading-snug text-encre-douce">
            Quand un appelant demande son argent, sa facture et son IBAN s&apos;affichent ici.
          </p>
          <Link href="/equipe" className="bouton self-start">
            Voir l&apos;équipe
          </Link>
        </section>
      )}
      <div className="flex flex-wrap items-start gap-5">
        {plans.error ? erreurLecture("Plans et commissions") : <ListePlans plans={(plans.data ?? []) as Plan[]} />}
        {paliers.error ? erreurLecture("Bonus par paliers") : <ListePaliers paliers={(paliers.data ?? []) as Palier[]} />}
      </div>
    </>
  );
}
