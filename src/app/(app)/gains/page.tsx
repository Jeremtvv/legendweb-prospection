import { Suspense } from "react";
import { Squelette } from "@/components/squelette";
import { connection } from "next/server";
import { type Coordonnees, VueCagnotte } from "@/components/vue-cagnotte";
import { type Contrat, type Demande, type Versement, avecFin } from "@/lib/commissions";
import { chargerBonus } from "@/lib/bonus";
import { monProfil } from "@/lib/profil";
import { createClient } from "@/lib/supabase/server";

export default function GainsPage() {
  return (
    <div className="flex flex-1 flex-col">
      <main className="mx-auto w-full max-w-5xl flex-1 p-6 md:p-10">
        <h1 className="text-2xl font-semibold">Ma cagnotte</h1>
        <p className="mt-1 text-neutral-600">
          Tes commissions s&apos;ajoutent ici. Retire ce que tu veux, quand tu veux : le site prépare ta facture et Legend
          Web te fait le virement. Chaque client te rapporte une commission par mois tant qu&apos;il reste abonné : pendant 12
          mois même si ton contrat s&apos;arrête, puis aussi longtemps que tu travailles avec nous.
        </p>
        <Suspense fallback={<Squelette className="mt-6" />}>
          <Contenu />
        </Suspense>
      </main>
    </div>
  );
}

async function Contenu() {
  await connection();
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  const email = ((auth?.claims?.email as string | undefined) ?? "").toLowerCase();
  const [contrats, versements, demandes, fact] = await Promise.all([
    supabase.from("contrats").select("*, prospects(nom)").ilike("appelant_email", email).order("signe_le", { ascending: false }),
    supabase.from("versements").select("*").ilike("appelant_email", email),
    supabase.from("demandes_versement").select("*").ilike("appelant_email", email).order("cree_le", { ascending: false }),
    supabase.from("facturation").select("*").eq("email", email).maybeSingle(),
  ]);
  const [{ bonus, paliers }, profil] = await Promise.all([chargerBonus(email), monProfil()]);
  return (
    <VueCagnotte
      bonus={bonus}
      paliers={paliers}
      c={avecFin(contrats.data as Contrat[] | null, profil?.fin_contrat)}
      v={(versements.data ?? []) as Versement[]}
      d={(demandes.data ?? []) as Demande[]}
      f={fact.data as Coordonnees}
    />
  );
}
