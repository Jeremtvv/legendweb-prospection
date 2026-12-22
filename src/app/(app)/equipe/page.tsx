import Link from "next/link";
import { Suspense } from "react";
import { Squelette } from "@/components/squelette";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { Avis } from "@/components/avis";
import { DemandesEnAttente } from "@/components/demandes";
import { type Demande, type Palier, type Plan } from "@/lib/commissions";
import { jourDeParis } from "@/lib/heure";
import { FormulaireAjout } from "./formulaire";
import { AccesMembre, FinContratMembre, ZoneMembre } from "./membre";
import { ListePaliers, ListePlans } from "./reglages";

type Membre = { email: string; nom: string; role: string; zone: string | null; fin_contrat: string | null; actif: boolean; cree_le: string };

export default function EquipePage() {
  return (
    <div className="flex flex-1 flex-col">
      <main className="mx-auto w-full max-w-5xl flex-1 p-6 md:p-10">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-semibold">Équipe</h1>
          <div className="flex flex-wrap gap-2">
            <Link href="/equipe/candidatures" className="rounded-lg border border-neutral-300 px-3 py-2 text-sm hover:bg-neutral-50">
              Candidatures
            </Link>
            <Link href="/equipe/apercu" className="rounded-lg border border-neutral-300 px-3 py-2 text-sm hover:bg-neutral-50">
              Voir comme un appelant
            </Link>
          </div>
        </div>
        <p className="mt-1 text-neutral-600">
          Les responsables voient tout. Un appelant ne voit que ses recherches, ses prospects et ses appels.
        </p>
        <Suspense>
          <Demandes />
        </Suspense>
        <section className="mt-8 rounded-2xl border border-neutral-200 p-5">
          <h2 className="font-semibold">Ajouter quelqu&apos;un</h2>
          <FormulaireAjout />
        </section>
        <Suspense fallback={<Squelette className="mt-8" />}>
          <Liste />
          <Plans />
          <Paliers />
        </Suspense>
        <Avis />
      </main>
    </div>
  );
}

async function Liste() {
  await connection();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("equipe")
    .select("email, nom, role, zone, fin_contrat, actif, cree_le")
    .order("role")
    .order("nom");
  if (error) {
    return <p className="mt-8 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-800">Lecture impossible : {error.message}</p>;
  }
  const membres = (data ?? []) as Membre[];
  return (
    <div className="mt-8 overflow-x-auto">
      <table className="w-full text-left text-sm">
        <thead className="text-neutral-500">
          <tr>
            <th className="py-2 pr-4 font-medium">Nom</th>
            <th className="py-2 pr-4 font-medium">Rôle</th>
            <th className="py-2 pr-4 font-medium">Zone</th>
            <th className="py-2 pr-4 font-medium">Fin de contrat</th>
            <th className="py-2 pr-4 font-medium">Accès</th>
          </tr>
        </thead>
        <tbody>
          {membres.map((m) => (
            <tr key={m.email} className={`border-t border-neutral-200 ${m.actif ? "" : "opacity-50"}`}>
              <td className="py-3 pr-4">
                {m.role === "appelant" ? (
                  <Link href={`/equipe/${encodeURIComponent(m.email)}`} className="font-medium hover:underline">
                    {m.nom}
                  </Link>
                ) : (
                  <span className="font-medium">{m.nom}</span>
                )}
                <span className="block text-xs text-neutral-500">{m.email}</span>
              </td>
              <td className="py-3 pr-4">{m.role === "admin" ? "Responsable" : "Appelant"}</td>
              <td className="py-3 pr-4">
                {m.role === "appelant" ? (
                  <ZoneMembre key={m.zone} email={m.email} nom={m.nom} zone={m.zone} />
                ) : (
                  <span className="text-neutral-500">Tout</span>
                )}
              </td>
              <td className="py-3 pr-4">
                {m.role === "appelant" ? (
                  <FinContratMembre key={m.fin_contrat} email={m.email} nom={m.nom} fin={m.fin_contrat} />
                ) : (
                  <span className="text-neutral-500">Aucune</span>
                )}
                {finContrat(m.fin_contrat)}
              </td>
              <td className="py-3 pr-4">
                {m.role === "appelant" ? (
                  <AccesMembre email={m.email} nom={m.nom} actif={m.actif} />
                ) : (
                  <span className="text-neutral-500">Actif</span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-3 text-sm text-neutral-500">
        Après sa fin de contrat, un appelant ne peut plus appeler ni chercher, mais il garde sa cagnotte pour être payé. S&apos;il
        continue, change la date. « Désactiver » lui retire tout accès, cagnotte comprise.
      </p>
    </div>
  );
}

// Prévenir avant la fin d'un contrat court : il faut en signer un nouveau pour continuer.
function finContrat(fin: string | null) {
  if (!fin) return null;
  const jours = Math.round((Date.parse(fin) - Date.parse(jourDeParis())) / 86_400_000);
  if (jours > 14) return null;
  return (
    <span className={`mt-1 block text-xs ${jours < 0 ? "text-red-700" : "text-amber-700"}`}>
      {jours < 0 ? "Contrat terminé" : jours === 0 ? "Se termine aujourd'hui" : `Se termine dans ${jours} jour${jours > 1 ? "s" : ""}`}
    </span>
  );
}

const erreurLecture = (quoi: string) => (
  <p role="alert" className="mt-10 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-800">
    {quoi} : la lecture n&apos;a pas marché. Recharge la page.
  </p>
);

// Les plans d'abonnement et la commission de l'appelant sur chacun.
async function Plans() {
  await connection();
  const supabase = await createClient();
  const { data, error } = await supabase.from("plans").select("*").order("ordre").order("cree_le");
  if (error) return erreurLecture("Plans et commissions");
  const plans = (data ?? []) as Plan[];
  return (
    <section className="mt-10 rounded-2xl border border-neutral-200 p-5">
      <h2 className="font-semibold">Plans et commissions</h2>
      <p className="mt-1 text-sm text-neutral-500">
        L&apos;appelant touche la commission du 1er mois 14 jours après la signature, puis la commission mensuelle
        tant que le client reste abonné (12 mois garantis par client, puis seulement s&apos;il travaille encore avec vous). Un changement ici ne touche pas les clients déjà signés.
      </p>
      <ListePlans plans={plans} />
    </section>
  );
}

async function Demandes() {
  await connection();
  const supabase = await createClient();
  const [{ data }, { data: equipe }] = await Promise.all([
    supabase.from("demandes_versement").select("*").eq("statut", "en_attente").order("cree_le"),
    supabase.from("equipe").select("email, nom"),
  ]);
  const demandes = (data ?? []) as Demande[];
  if (demandes.length === 0) return null;
  const noms = new Map((equipe ?? []).map((m) => [m.email.toLowerCase(), m.nom as string]));
  return (
    <section className="mt-8 rounded-2xl border border-amber-300 p-5">
      <h2 className="font-semibold">Versements à faire ({demandes.length})</h2>
      <p className="mt-1 text-sm text-neutral-500">Fais le virement depuis ta banque, puis clique « Virement fait ».</p>
      <DemandesEnAttente demandes={demandes} avecNom={noms} />
    </section>
  );
}

// Bonus par paliers : réglables à tout moment ; un bonus déjà obtenu ne change pas.
async function Paliers() {
  await connection();
  const supabase = await createClient();
  const { data, error } = await supabase.from("paliers").select("id, clients, bonus").order("clients");
  if (error) return erreurLecture("Bonus par paliers");
  const paliers = (data ?? []) as Palier[];
  return (
    <section className="mt-10 rounded-2xl border border-neutral-200 p-5">
      <h2 className="font-semibold">Bonus par paliers</h2>
      <p className="mt-1 text-sm text-neutral-500">
        Quand un appelant atteint le nombre de clients validés (signés, passés les 14 jours), le bonus tombe une seule
        fois dans sa cagnotte. Vous pouvez les augmenter quand l&apos;entreprise grandit : les bonus déjà obtenus ne
        changent pas.
      </p>
      <ListePaliers paliers={paliers} />
    </section>
  );
}
