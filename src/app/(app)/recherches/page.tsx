import Link from "next/link";
import { Suspense } from "react";
import { Squelette } from "@/components/squelette";
import { connection } from "next/server";
import { Rafraichir } from "@/components/rafraichir";
import {
  type Bilan,
  STATUTS_RECHERCHE,
  dateCourte,
  libelleTaille,
  rechercheActive,
  zoneEpuisee,
} from "@/lib/recherches";
import { monProfil } from "@/lib/profil";
import { createClient } from "@/lib/supabase/server";
import { FormulaireRecherche } from "./formulaire";

export default function RecherchesPage() {
  return (
    <div className="flex flex-1 flex-col">
      <main className="mx-auto w-full max-w-4xl flex-1 p-8">
        <h1 className="text-2xl font-semibold">Nouvelle recherche</h1>
        <p className="mt-1 text-neutral-600">Un ou plusieurs métiers dans une zone.</p>
        <Suspense>
          <MaZone />
        </Suspense>
        <section className="mt-6 rounded-2xl border border-neutral-200 p-6">
          <FormulaireRecherche />
        </section>

        <h2 className="mt-10 text-lg font-semibold">Historique</h2>
        <Suspense fallback={<Squelette className="mt-3" />}>
          <Historique />
        </Suspense>
      </main>
    </div>
  );
}

async function MaZone() {
  await connection();
  const profil = await monProfil();
  if (profil?.role !== "appelant" || !profil.zone) return null;
  return (
    <p className="mt-3 inline-block rounded-full border border-emerald-300 px-3 py-1 text-sm text-emerald-800">
      Ta zone : {profil.zone}
    </p>
  );
}

async function Historique() {
  await connection();
  const admin = (await monProfil())?.role === "admin";
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("recherches")
    .select(
      "id, metier, niche, ville, code_postal, rayon_km, taille, statut, erreur, nb_trouves, nb_nouveaux, nb_connus, cout, auteur_email, cree_le",
    )
    .order("cree_le", { ascending: false })
    .limit(50);

  if (error) {
    return (
      <p className="mt-3 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-800">
        Lecture impossible : {error.message}
      </p>
    );
  }
  if (!data?.length) {
    return <p className="mt-3 text-sm text-neutral-500">Aucune recherche pour l&apos;instant.</p>;
  }

  // Où en sont les appels de chaque recherche (les erreurs de lecture laissent la colonne vide).
  const { data: bilans } = await supabase
    .from("bilan_recherches")
    .select("*")
    .in("recherche_id", data.map((r) => r.id));
  const bilanDe = new Map(((bilans ?? []) as Bilan[]).map((b) => [b.recherche_id, b]));

  return (
    <div className="mt-3 overflow-x-auto">
      <Rafraichir actif={data.some((r) => rechercheActive(r.statut))} />
      <table className="w-full text-left text-sm">
        <thead className="text-neutral-500">
          <tr>
            <th className="py-2 pr-4 font-medium">Métier</th>
            <th className="py-2 pr-4 font-medium">Zone</th>
            <th className="py-2 pr-4 font-medium">Date</th>
            <th className="py-2 pr-4 font-medium">Par</th>
            <th className="py-2 pr-4 text-right font-medium">Trouvés</th>
            <th className="py-2 pr-4 text-right font-medium">Nouveaux</th>
            <th className="py-2 pr-4 text-right font-medium">Déjà connus</th>
            <th className="py-2 pr-4 text-right font-medium">Appelées</th>
            {admin && <th className="py-2 pr-4 text-right font-medium">Coût</th>}
            <th className="py-2 font-medium">Statut</th>
          </tr>
        </thead>
        <tbody>
          {data.map((r) => {
            const b = bilanDe.get(r.id);
            return (
              <tr key={r.id} className="border-t border-neutral-200">
                <td className="py-2 pr-4">
                  <Link href={`/recherches/${r.id}`} className="font-medium underline-offset-2 hover:underline">
                    {r.metier}
                  </Link>
                  {r.niche && <span className="block text-xs text-neutral-500">{r.niche}</span>}
                </td>
                <td className="py-2 pr-4">
                  {r.ville}
                  {r.code_postal && <span className="text-neutral-500"> ({r.code_postal})</span>}
                  <span className="block text-xs text-neutral-500">
                    {r.rayon_km ? `${r.rayon_km} km autour` : "Commune seule"}
                    {r.taille !== "toutes" && ` · ${libelleTaille(r.taille)}`}
                  </span>
                </td>
                <td className="py-2 pr-4 whitespace-nowrap">{dateCourte(r.cree_le)}</td>
                <td className="py-2 pr-4">{r.auteur_email?.split("@")[0] ?? "—"}</td>
                <td className="py-2 pr-4 text-right">{r.nb_trouves}</td>
                <td className="py-2 pr-4 text-right">{r.nb_nouveaux}</td>
                <td className="py-2 pr-4 text-right">{r.nb_connus}</td>
                <td className="py-2 pr-4 text-right whitespace-nowrap">
                  {b ? `${b.appelees} / ${b.total}` : "—"}
                </td>
                {admin && (
                  <td className="py-2 pr-4 text-right">
                    {Number(r.cout).toLocaleString("fr-FR", { style: "currency", currency: "USD" })}
                  </td>
                )}
                <td className="py-2">
                  <Link href={`/recherches/${r.id}`} className={r.statut === "echouee" ? "text-red-700" : undefined}>
                    {STATUTS_RECHERCHE[r.statut] ?? r.statut}
                  </Link>
                  {zoneEpuisee(b) && (
                    <span className="mt-1 block w-fit rounded-full bg-neutral-900 px-2 py-0.5 text-xs text-white">
                      Zone épuisée
                    </span>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
