import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Squelette } from "@/components/squelette";
import { connection } from "next/server";
import { Gains } from "@/components/gains";
import { chargerBonus } from "@/lib/bonus";
import { DemandesEnAttente } from "@/components/demandes";
import { type Contrat, type Demande, type Versement, avecFin, dateFr, eur } from "@/lib/commissions";
import { STATUTS_PROSPECT, nomPropre } from "@/lib/recherches";
import { createClient } from "@/lib/supabase/server";
import { ajouterVersement, resilierContrat } from "../actions";

const JOURS = 14;
const CHAMP = "rounded-lg border border-neutral-300 bg-transparent px-3 py-2 text-sm";
const BOUTON = "rounded-lg border border-neutral-300 px-3 py-2 text-sm hover:bg-neutral-50";

export default function SuiviAppelant(props: PageProps<"/equipe/[email]">) {
  return (
    <div className="flex flex-1 flex-col">
      <main className="mx-auto w-full max-w-5xl flex-1 p-6 md:p-10">
        <Link href="/equipe" className="text-sm text-neutral-600 hover:text-neutral-900">
          ← Équipe
        </Link>
        <Suspense fallback={<Squelette className="mt-6" />}>
          <Contenu params={props.params} searchParams={props.searchParams} />
        </Suspense>
      </main>
    </div>
  );
}

const ilYaJours = (n: number) => new Date(Date.now() - n * 86_400_000).toISOString();
const jourParis = (iso: string) => new Date(iso).toLocaleDateString("fr-CA", { timeZone: "Europe/Paris" });

async function Contenu({ params, searchParams }: PageProps<"/equipe/[email]">) {
  await connection();
  const { echec } = await searchParams;
  const email = decodeURIComponent((await params).email).toLowerCase();
  const supabase = await createClient();
  const depuis = ilYaJours(JOURS);

  const [membre, recherches, appels, pitchs, contrats, versements, demandes] = await Promise.all([
    supabase.from("equipe").select("email, nom, role, zone, actif, fin_contrat").eq("email", email).maybeSingle(),
    supabase.from("recherches").select("id, metier, ville, nb_nouveaux, cree_le").ilike("auteur_email", email).gte("cree_le", depuis).order("cree_le", { ascending: false }),
    supabase.from("appels").select("id, resultat, cree_le, prospect_id, prospects(nom)").ilike("auteur_email", email).gte("cree_le", depuis).order("cree_le", { ascending: false }),
    supabase.from("prospects").select("id, nom, pitch:donnees->pitch->>date").eq("donnees->pitch->>par", email),
    supabase.from("contrats").select("*, prospects(nom)").ilike("appelant_email", email).order("signe_le", { ascending: false }),
    supabase.from("versements").select("*").ilike("appelant_email", email).order("verse_le", { ascending: false }),
    supabase.from("demandes_versement").select("*").ilike("appelant_email", email).eq("statut", "en_attente").order("cree_le"),
  ]);
  if (!membre.data) notFound();
  const m = membre.data;
  const { bonus } = await chargerBonus(email);

  // Activité jour par jour (heure de Paris).
  const jours = Array.from({ length: JOURS }, (_, i) => jourParis(ilYaJours(i)));
  const parJour = new Map(jours.map((j) => [j, { recherches: 0, appels: 0, joints: 0, pitchs: 0, clients: 0 }]));
  for (const r of recherches.data ?? []) {
    const j = parJour.get(jourParis(r.cree_le));
    if (j) j.recherches++;
  }
  for (const a of appels.data ?? []) {
    const j = parJour.get(jourParis(a.cree_le));
    if (!j) continue;
    j.appels++;
    if (a.resultat !== "pas_de_reponse") j.joints++;
    if (a.resultat === "client") j.clients++;
  }
  for (const p of pitchs.data ?? []) {
    const j = p.pitch ? parJour.get(jourParis(String(p.pitch))) : undefined;
    if (j) j.pitchs++;
  }
  const total = { appels: appels.data?.length ?? 0, recherches: recherches.data?.length ?? 0, pitchs: pitchs.data?.length ?? 0 };

  const listeContrats = avecFin(contrats.data as Contrat[] | null, m.fin_contrat);
  return (
    <>
      <div className="mt-4 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">{m.nom}</h1>
          <Link href={`/equipe/apercu?qui=${encodeURIComponent(m.email)}`} className="text-sm underline">
            Voir ce qu&apos;il voit
          </Link>
          <p className="mt-1 text-sm text-neutral-500">
            {m.email} · {m.role === "admin" ? "Responsable" : "Appelant"}
            {m.zone ? ` · Zone : ${m.zone}` : ""}
            {m.fin_contrat && ` · Fin de contrat : ${dateFr(m.fin_contrat)}`}
            {!m.actif && " · Désactivé"}
          </p>
        </div>
        <p className="text-sm text-neutral-600">
          {JOURS} derniers jours : {total.recherches} recherches, {total.appels} appels, {total.pitchs} pitchs
        </p>
      </div>

      {echec && (
        <p role="alert" className="mt-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-800">
          {echec === "versement"
            ? "Le versement n'a pas pu être enregistré. Réessaie."
            : "La résiliation n'a pas pu être enregistrée. Réessaie."}
        </p>
      )}

      <section className="mt-8 rounded-2xl border border-neutral-200 p-5">
        <h2 className="font-semibold">Activité jour par jour</h2>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="text-neutral-500">
              <tr>
                <th className="py-2 pr-4 font-medium">Jour</th>
                <th className="py-2 pr-4 text-right font-medium">Recherches</th>
                <th className="py-2 pr-4 text-right font-medium">Appels</th>
                <th className="py-2 pr-4 text-right font-medium">Décrochés</th>
                <th className="py-2 pr-4 text-right font-medium">Pitchs</th>
                <th className="py-2 text-right font-medium">Clients</th>
              </tr>
            </thead>
            <tbody>
              {jours.map((j) => {
                const d = parJour.get(j)!;
                const vide = !d.recherches && !d.appels && !d.pitchs;
                return (
                  <tr key={j} className={`border-t border-neutral-200 ${vide ? "text-neutral-400" : ""}`}>
                    <td className="py-2 pr-4">{new Date(`${j}T12:00:00`).toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "short" })}</td>
                    <td className="py-2 pr-4 text-right">{d.recherches}</td>
                    <td className="py-2 pr-4 text-right">{d.appels}</td>
                    <td className="py-2 pr-4 text-right">{d.joints}</td>
                    <td className="py-2 pr-4 text-right">{d.pitchs}</td>
                    <td className="py-2 text-right">{d.clients}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <section className="mt-8 rounded-2xl border border-neutral-200 p-5">
        <h2 className="font-semibold">Clients rapportés et commissions</h2>
        <p className="mt-1 text-sm text-neutral-500">
          Le 1er mois est dû 14 jours après la signature, puis la commission mensuelle tant que le client reste abonné :
          12 mois garantis par client, puis seulement si l&apos;appelant travaille encore avec vous.
        </p>
        <div className="mt-4">
          <Gains
            contrats={listeContrats}
            versements={(versements.data ?? []) as Versement[]}
            bonus={bonus}
            actionsContrat={(c) =>
              !c.resilie_le && (
                <form action={resilierContrat}>
                  <input type="hidden" name="id" value={c.id} />
                  <input type="hidden" name="appelant" value={email} />
                  <button type="submit" className="text-xs text-red-700 hover:underline">
                    Résilié aujourd&apos;hui
                  </button>
                </form>
              )
            }
          />
        </div>

        <p className="mt-6 border-t border-neutral-200 pt-5 text-sm text-neutral-600">
          Un nouveau client ? Ouvre la fiche de l&apos;entreprise, puis « Client signé » : tu y choisis l&apos;appelant.
        </p>
      </section>

      <section className="mt-8 rounded-2xl border border-neutral-200 p-5">
        <h2 className="font-semibold">Demandes de versement en attente</h2>
        <DemandesEnAttente demandes={(demandes.data ?? []) as Demande[]} />
      </section>

      <section className="mt-8 rounded-2xl border border-neutral-200 p-5">
        <h2 className="font-semibold">Versements</h2>
        {(versements.data ?? []).length > 0 && (
          <ul className="mt-3 divide-y divide-neutral-200 text-sm">
            {((versements.data ?? []) as Versement[]).map((v) => (
              <li key={v.id} className="flex justify-between py-2">
                <span>
                  {dateFr(v.verse_le)}
                  {v.note && <span className="text-neutral-500"> · {v.note}</span>}
                </span>
                <span>{eur(Number(v.montant))}</span>
              </li>
            ))}
          </ul>
        )}
        <form action={ajouterVersement} className="mt-4 flex flex-wrap items-end gap-3">
          <input type="hidden" name="appelant" value={email} />
          <label className="flex flex-col gap-1 text-sm">
            Montant (€)
            <input name="montant" inputMode="decimal" required className={`${CHAMP} w-28`} />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            Versé le
            <input type="date" name="verse_le" className={CHAMP} />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            Note
            <input name="note" placeholder="Virement facture n°…" className={CHAMP} />
          </label>
          <button type="submit" className={BOUTON}>
            Noter le versement
          </button>
        </form>
      </section>

      <section className="mt-8 rounded-2xl border border-neutral-200 p-5">
        <h2 className="font-semibold">Derniers appels</h2>
        {(appels.data ?? []).length === 0 ? (
          <p className="mt-3 text-sm text-neutral-500">Aucun appel sur les {JOURS} derniers jours.</p>
        ) : (
          <ul className="mt-3 divide-y divide-neutral-200 text-sm">
            {(appels.data ?? []).slice(0, 30).map((a) => {
              const p = a.prospects as unknown as { nom: string } | null;
              return (
                <li key={a.id} className="flex justify-between gap-4 py-2">
                  <Link href={`/prospects/${a.prospect_id}`} className="hover:underline">
                    {nomPropre(p?.nom) || "Prospect"}
                  </Link>
                  <span className="text-neutral-500">
                    {STATUTS_PROSPECT[a.resultat] ?? a.resultat} · {new Date(a.cree_le).toLocaleString("fr-FR", { timeZone: "Europe/Paris", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </>
  );
}
