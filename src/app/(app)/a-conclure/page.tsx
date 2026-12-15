import Link from "next/link";
import { Suspense } from "react";
import { Squelette } from "@/components/squelette";
import { connection } from "next/server";
import { Bulle } from "@/components/bulle";
import { bullesParProspect } from "@/lib/messages";
import { NoteRelais } from "@/components/fiche-relais";
import { Parcours } from "@/components/parcours";
import type { Plan } from "@/lib/commissions";
import { telephoneLisible } from "@/lib/fiche";
import { monProfil } from "@/lib/profil";
import { dateCourte, joursDepuis, nomPropre } from "@/lib/recherches";
import type { Relais } from "@/lib/relais";
import { createClient } from "@/lib/supabase/server";
import { avancerRelais, signerRelais } from "./actions";

export default function AConclurePage({ searchParams }: PageProps<"/a-conclure">) {
  return (
    <div className="flex flex-1 flex-col">
      <main className="mx-auto w-full max-w-5xl flex-1 p-6 md:p-10">
        <Suspense fallback={<Squelette className="" />}>
          <Contenu searchParams={searchParams} />
        </Suspense>
      </main>
    </div>
  );
}

async function Contenu({ searchParams }: Pick<PageProps<"/a-conclure">, "searchParams">) {
  await connection();
  const { echec } = await searchParams;
  const profil = await monProfil();
  const admin = profil?.role === "admin";
  const supabase = await createClient();
  const [{ data }, { data: plans }, { data: equipe }] = await Promise.all([
    supabase.from("relais").select("*, prospects(nom, telephone, ville, metier)").order("maj_le", { ascending: false }),
    admin ? supabase.from("plans").select("*").eq("actif", true).order("ordre") : Promise.resolve({ data: [] }),
    supabase.from("equipe").select("email, nom"),
  ]);
  const relais = (data ?? []) as Relais[];
  const noms = new Map((equipe ?? []).map((m) => [m.email.toLowerCase(), m.nom as string]));
  const enCours = relais.filter((r) => r.etape === "a_conclure" || r.etape === "conclu");
  const termines = relais.filter((r) => r.etape === "signe" || r.etape === "perdu");
  const bulles = await bullesParProspect(relais.map((r) => r.prospect_id));

  return (
    <>
      <h1 className="text-2xl font-semibold">{admin ? "À conclure" : "Mes prospects transmis"}</h1>
      <p className="mt-1 text-neutral-600">
        {admin
          ? "Les prospects chauds transmis par les appelants. Rappelez-les, puis faites avancer : conclu, puis signé. Le client reste au nom de l'appelant pour sa commission."
          : "Les prospects que tu as transmis. Les responsables les rappellent et concluent ; tu vois ici où ils en sont. Signé, la commission arrive dans ta cagnotte."}
      </p>

      {echec && (
        <p role="alert" className="mt-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-800">
          {echec === "contrat"
            ? "Cette entreprise a déjà un contrat en cours : rien n'a été enregistré."
            : "La signature n'a pas pu être enregistrée. Réessaie."}
        </p>
      )}

      <h2 className="mt-8 font-semibold">En cours ({enCours.length})</h2>
      {enCours.length === 0 && <p className="mt-2 text-sm text-neutral-500">Rien en cours.</p>}
      <div className="mt-3 flex flex-col gap-4">
        {enCours.map((r) => (
          <Carte key={r.id} r={r} bulle={bulles.get(r.prospect_id)} admin={admin} nom={noms.get(r.appelant_email.toLowerCase())} plans={(plans ?? []) as Plan[]} />
        ))}
      </div>

      {termines.length > 0 && (
        <>
          <h2 className="mt-10 font-semibold">Terminés</h2>
          <ul className="mt-3 divide-y divide-neutral-200 text-sm">
            {termines.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <Link href={`/prospects/${r.prospect_id}`} className="font-medium hover:underline">
                  {nomPropre(r.prospects?.nom) || "Prospect"}
                </Link>
                <span className="flex items-center gap-3 text-neutral-500">
                  {admin && <span>par {noms.get(r.appelant_email.toLowerCase()) ?? r.appelant_email}</span>}
                  <span>{dateCourte(r.maj_le)}</span>
                  <Bulle prospectId={r.prospect_id} total={bulles.get(r.prospect_id)?.total ?? 0} nonLus={bulles.get(r.prospect_id)?.nonLus ?? 0} />
                  <Parcours etape={r.etape} />
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}

function Carte({
  r,
  bulle,
  admin,
  nom,
  plans,
}: {
  r: Relais;
  bulle?: { total: number; nonLus: number };
  admin: boolean;
  nom?: string;
  plans: Plan[];
}) {
  return (
    <article className="rounded-2xl border border-neutral-200 p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link href={`/prospects/${r.prospect_id}`} className="text-lg font-semibold hover:underline">
            {nomPropre(r.prospects?.nom) || "Prospect"}
          </Link>
          <p className="text-sm text-neutral-500">
            {[r.prospects?.metier, nomPropre(r.prospects?.ville)].filter(Boolean).join(" · ")}
            {r.prospects?.telephone && ` · ${telephoneLisible(r.prospects.telephone)}`}
            {admin && ` · transmis par ${nom ?? r.appelant_email} le ${dateCourte(r.cree_le)}`}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {admin && r.etape === "a_conclure" && joursDepuis(r.cree_le) >= 1 && (
            <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs text-amber-900">
              Attend ton appel depuis {joursDepuis(r.cree_le)} jour{joursDepuis(r.cree_le) > 1 ? "s" : ""}
            </span>
          )}
          <Bulle prospectId={r.prospect_id} total={bulle?.total ?? 0} nonLus={bulle?.nonLus ?? 0} />
          <Parcours etape={r.etape} />
        </div>
      </div>
      <div className="mt-4">
        <NoteRelais r={r} />
      </div>
      {admin && (
        <div className="mt-5 flex flex-wrap items-end gap-3 border-t border-neutral-200 pt-4">
          {r.etape === "a_conclure" && (
            <form action={avancerRelais}>
              <input type="hidden" name="id" value={r.id} />
              <input type="hidden" name="etape" value="conclu" />
              <button type="submit" className="rounded-lg border border-emerald-400 px-3 py-2 text-sm hover:bg-neutral-50">
                Conclu
              </button>
            </form>
          )}
          <form action={signerRelais} className="flex flex-wrap items-end gap-2">
            <input type="hidden" name="id" value={r.id} />
            <select name="plan" className="rounded-lg border border-neutral-300 bg-transparent px-2 py-2 text-sm">
              {plans.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nom} ({p.prix_mensuel} €/mois)
                </option>
              ))}
            </select>
            <input type="date" name="signe_le" className="rounded-lg border border-neutral-300 bg-transparent px-2 py-2 text-sm" />
            <button type="submit" className="rounded-lg bg-emerald-700 px-3 py-2 text-sm font-medium text-white hover:bg-emerald-800">
              Signé
            </button>
          </form>
          <form action={avancerRelais} className="ml-auto">
            <input type="hidden" name="id" value={r.id} />
            <input type="hidden" name="etape" value="perdu" />
            <button type="submit" className="rounded-lg px-3 py-2 text-sm text-neutral-500 hover:underline">
              Perdu
            </button>
          </form>
        </div>
      )}
    </article>
  );
}
