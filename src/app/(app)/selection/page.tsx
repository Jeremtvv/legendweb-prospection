import Link from "next/link";
import { Suspense } from "react";
import { OngletsDuRole } from "@/components/onglets-du-role";
import { connection } from "next/server";
import { Squelette } from "@/components/squelette";
import type { Dossier } from "@/lib/dossier";
import { type Registre, telephoneLisible } from "@/lib/fiche";
import { monProfil } from "@/lib/profil";
import { STATUTS_PROSPECT, libelleTranche, nomPropre } from "@/lib/recherches";
import { createClient } from "@/lib/supabase/server";

const PAR_PAGE = 50;
const CHAMP = "rounded-lg border border-neutral-300 px-3 py-2 text-sm";

export default function SelectionPage(props: PageProps<"/selection">) {
  return (
    <div className="flex flex-1 flex-col">
      <main className="page">
        <Suspense fallback={<div className="h-13" />}>
          <OngletsDuRole />
        </Suspense>
        <div>
        <h1 className="text-2xl font-semibold">Notre sélection</h1>
        <p className="mt-1 text-neutral-600">
          Des entreprises étudiées une par une, les meilleures en premier. Clique sur un nom : ce qui ne va pas sur leur
          site, quoi leur dire et quoi répondre. Les appelants ne voient pas cette liste.
        </p>
        <Suspense fallback={<Squelette className="mt-6" />}>
          <Liste searchParams={props.searchParams} />
        </Suspense>
        </div>
      </main>
    </div>
  );
}

type Ligne = {
  id: string;
  nom: string;
  metier: string | null;
  ville: string | null;
  code_postal: string | null;
  telephone: string | null;
  statut: string;
  selection_rang: number;
  registre: Registre | null;
  dossier: Dossier | null;
};

async function Liste({ searchParams }: Pick<PageProps<"/selection">, "searchParams">) {
  await connection();
  if ((await monProfil())?.role !== "admin") {
    return <p className="mt-6 text-neutral-600">Cette page est réservée aux responsables.</p>;
  }
  const sp = await searchParams;
  const un = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : (v ?? "")).trim().slice(0, 100);
  const f = { q: un(sp.q), metier: un(sp.metier), statut: un(sp.statut) in STATUTS_PROSPECT ? un(sp.statut) : "" };
  const page = Math.max(1, Number.parseInt(un(sp.page), 10) || 1);

  const supabase = await createClient();
  let requete = supabase
    .from("prospects")
    .select(
      "id, nom, metier, ville, code_postal, telephone, statut, selection_rang, registre:donnees->registre, dossier:donnees->dossier",
      { count: "exact" },
    )
    .not("selection_rang", "is", null)
    .order("selection_rang")
    .range((page - 1) * PAR_PAGE, page * PAR_PAGE - 1);
  const mot = f.q.replace(/[%_,()"\\]/g, " ").trim();
  if (mot) requete = requete.or(`nom.ilike.%${mot}%,ville.ilike.%${mot}%,code_postal.like.${mot}%`);
  if (f.metier) requete = requete.eq("metier", f.metier);
  if (f.statut) requete = requete.eq("statut", f.statut);

  const [{ data, count, error }, { data: tous }] = await Promise.all([
    requete,
    supabase.from("prospects").select("metier, statut").not("selection_rang", "is", null).limit(1000),
  ]);
  if (error) {
    return <p className="mt-6 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-800">Lecture impossible : {error.message}</p>;
  }
  const lignes = (data ?? []) as unknown as Ligne[];
  const metiers = [...new Set((tous ?? []).map((t) => t.metier).filter(Boolean) as string[])].sort((a, b) => a.localeCompare(b, "fr"));
  const reste = (tous ?? []).filter((t) => t.statut === "a_appeler").length;
  const total = count ?? 0;
  const pages = Math.max(1, Math.ceil(total / PAR_PAGE));
  const lien = (n: number) => `/selection?${new URLSearchParams({ ...f, page: String(n) })}`;

  return (
    <>
      <form className="mt-6 flex flex-wrap items-end gap-3">
        <input name="q" defaultValue={f.q} placeholder="Nom, ville ou code postal" aria-label="Nom, ville ou code postal" className={CHAMP} />
        <select name="metier" defaultValue={f.metier} aria-label="Métier" className={CHAMP}>
          <option value="">Tous les métiers</option>
          {metiers.map((m) => (
            <option key={m}>{m}</option>
          ))}
        </select>
        <select name="statut" defaultValue={f.statut} aria-label="Statut" className={CHAMP}>
          <option value="">Tous les statuts</option>
          {Object.entries(STATUTS_PROSPECT).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
        <button type="submit" className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-800">
          Filtrer
        </button>
        {(f.q || f.metier || f.statut) && (
          <Link href="/selection" className="py-2 text-sm underline">
            Tout voir
          </Link>
        )}
      </form>
      <p className="mt-4 text-sm text-neutral-600">
        {total} entreprise{total > 1 ? "s" : ""} · {reste} pas encore appelée{reste > 1 ? "s" : ""} dans toute la sélection
      </p>

      {lignes.length === 0 ? (
        <p className="mt-6 text-neutral-500">Aucune entreprise ici.</p>
      ) : (
        <ul className="mt-4 flex flex-col gap-3">
          {lignes.map((l) => (
            <li key={l.id} className="rounded-2xl border border-neutral-200 p-5">
              <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-2">
                <div className="min-w-0">
                  <Link href={`/prospects/${l.id}`} className="text-lg font-semibold hover:underline">
                    {l.selection_rang}. {l.nom}
                  </Link>
                  <p className="text-sm text-neutral-600">
                    {[
                      l.metier,
                      `${nomPropre(l.ville)}${l.code_postal ? ` (${l.code_postal.slice(0, 2)})` : ""}`,
                      libelleTranche(l.registre?.tranche_effectif_salarie),
                      l.dossier?.avis && `${l.dossier.avis.note.toLocaleString("fr-FR")}/5 sur Google`,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                </div>
                <div className="flex items-center gap-3 text-sm">
                  {l.telephone && (
                    <a href={`tel:${l.telephone}`} className="font-medium whitespace-nowrap underline">
                      {telephoneLisible(l.telephone)}
                    </a>
                  )}
                  <span className="rounded-full bg-neutral-100 px-3 py-1 whitespace-nowrap">{STATUTS_PROSPECT[l.statut] ?? l.statut}</span>
                </div>
              </div>
              {l.dossier && <p className="mt-2 text-sm text-neutral-700">{l.dossier.resume}</p>}
            </li>
          ))}
        </ul>
      )}

      {pages > 1 && (
        <div className="mt-6 flex items-center justify-between text-sm">
          {page > 1 ? <Link href={lien(page - 1)} className="underline">← Précédentes</Link> : <span />}
          <span className="text-neutral-500">
            Page {page} sur {pages}
          </span>
          {page < pages ? <Link href={lien(page + 1)} className="underline">Suivantes →</Link> : <span />}
        </div>
      )}
    </>
  );
}
