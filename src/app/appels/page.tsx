import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { Entete } from "@/components/entete";
import { COLONNES_DU_JOUR, type LigneDuJour, motif } from "@/lib/appels";
import { telephoneLisible } from "@/lib/fiche";
import { nomPropre } from "@/lib/recherches";
import { createClient } from "@/lib/supabase/server";

const MAX = 200;

export default function AppelsPage() {
  return (
    <div className="flex flex-1 flex-col">
      <Entete />
      <main className="mx-auto w-full max-w-5xl flex-1 p-8">
        <h1 className="text-2xl font-semibold">Liste du jour</h1>
        <p className="mt-1 text-neutral-600">
          Les nouveaux prospects, plus les rappels qui tombent aujourd&apos;hui. Tous tes rappels sont rangés à part
          dans <Link href="/a-rappeler" className="underline">À rappeler</Link>.
        </p>
        <Suspense fallback={<p className="mt-6 text-neutral-500">Chargement…</p>}>
          <Liste />
        </Suspense>
      </main>
    </div>
  );
}

async function Liste() {
  await connection();
  const supabase = await createClient();
  const [{ data, count, error }, { count: sansTel }, { count: parEmail }] = await Promise.all([
    supabase
      .from("liste_du_jour")
      .select(COLONNES_DU_JOUR, { count: "exact" })
      .order("rang")
      .order("prochain_appel", { ascending: true, nullsFirst: false })
      .order("cree_le")
      .limit(MAX),
    supabase
      .from("prospects")
      .select("id", { count: "exact", head: true })
      .eq("statut", "a_appeler")
      .is("telephone", null),
    supabase
      .from("prospects")
      .select("id", { count: "exact", head: true })
      .eq("canal", "email")
      .eq("statut", "pas_de_reponse"),
  ]);

  if (error) {
    return (
      <p className="mt-6 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-800">
        Lecture impossible : {error.message}
      </p>
    );
  }
  const lignes = (data ?? []) as LigneDuJour[];
  const total = count ?? lignes.length;

  return (
    <>
      <div className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-neutral-200 p-6">
        <div>
          <p className="text-3xl font-semibold">{total}</p>
          <p className="text-sm text-neutral-600">
            {total > 1 ? "prospects à appeler aujourd'hui" : "prospect à appeler aujourd'hui"}
          </p>
        </div>
        {total > 0 && (
          <Link
            href="/appels/mode"
            className="rounded-lg bg-emerald-700 px-5 py-3 font-medium text-white hover:bg-emerald-800"
          >
            Lancer le mode appel
          </Link>
        )}
      </div>

      {((sansTel ?? 0) > 0 || (parEmail ?? 0) > 0) && (
        <ul className="mt-4 flex flex-col gap-1 text-sm text-neutral-600">
          {(sansTel ?? 0) > 0 && (
            <li>
              {sansTel} prospect{sansTel! > 1 ? "s" : ""} sans téléphone pour l&apos;instant (pas dans la
              liste). Le numéro sera cherché sur Google Maps à l&apos;étape 14.
            </li>
          )}
          {(parEmail ?? 0) > 0 && (
            <li>
              {parEmail} prospect{parEmail! > 1 ? "s" : ""} sans réponse après 3 appels : on passe à
              l&apos;email (les brouillons arrivent à l&apos;étape 12).
            </li>
          )}
        </ul>
      )}

      {lignes.length === 0 ? (
        <p className="mt-6 text-neutral-500">
          Rien à appeler aujourd&apos;hui. Lance une{" "}
          <Link href="/recherches" className="underline">
            nouvelle recherche
          </Link>{" "}
          pour trouver des prospects.
        </p>
      ) : (
        <div className="mt-6 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-neutral-200 text-neutral-500">
              <tr>
                <th className="py-2 pr-4 font-normal">Entreprise</th>
                <th className="py-2 pr-4 font-normal">Ville</th>
                <th className="py-2 pr-4 font-normal">Téléphone</th>
                <th className="py-2 font-normal">Pourquoi aujourd&apos;hui</th>
              </tr>
            </thead>
            <tbody>
              {lignes.map((l) => (
                <tr key={l.id} className="border-b border-neutral-100">
                  <td className="py-2 pr-4">
                    <Link href={`/prospects/${l.id}`} className="font-medium hover:underline">
                      {l.nom}
                    </Link>
                    <span className="block text-xs text-neutral-500">{l.metier ?? ""}</span>
                  </td>
                  <td className="py-2 pr-4">{nomPropre(l.ville) || "—"}</td>
                  <td className="py-2 pr-4 whitespace-nowrap">{telephoneLisible(l.telephone)}</td>
                  <td className="py-2">
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs ${
                        l.rang === 1 ? "bg-amber-100 text-amber-900" : "bg-neutral-100 text-neutral-700"
                      }`}
                    >
                      {motif(l)}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {total > lignes.length && (
            <p className="mt-3 text-sm text-neutral-500">
              Les {MAX} premiers sur {total}. Le mode appel les propose tous, un par un.
            </p>
          )}
        </div>
      )}
    </>
  );
}
