import Link from "next/link";
import { Suspense } from "react";
import { Squelette } from "@/components/squelette";
import { connection } from "next/server";
import { MenuPoints, STYLE_ACTION } from "@/components/menu-points";
import { COLONNES_DU_JOUR, type LigneDuJour, motif } from "@/lib/appels";
import { type EtatAudit, etatAudit } from "@/lib/audit";
import { telephoneLisible } from "@/lib/fiche";
import { nomPropre } from "@/lib/recherches";
import { monProfil } from "@/lib/profil";
import { createClient } from "@/lib/supabase/server";
import { partager, remettreDuJour, retirerDuJour } from "@/app/(app)/liste-partagee/actions";

const MAX = 200;

const STYLE_AUDIT: Record<EtatAudit, string> = {
  pret: "bg-emerald-100 text-emerald-900",
  a_faire: "bg-amber-100 text-amber-900",
  sans_site: "bg-neutral-100 text-neutral-700",
  illisible: "bg-neutral-100 text-neutral-700",
  rien_vu: "bg-neutral-100 text-neutral-700",
};

export default function AppelsPage() {
  return (
    <div className="flex flex-1 flex-col">
      <main className="mx-auto w-full max-w-5xl flex-1 p-8">
        <h1 className="text-2xl font-semibold">Appels du jour</h1>
        <p className="mt-1 text-neutral-600">
          D&apos;abord les rappels du jour, puis les nouveaux prospects, en commençant par ceux à qui tu as le plus à dire. Tous tes rappels sont rangés à part
          dans <Link href="/a-rappeler" className="underline">À rappeler</Link>.
        </p>
        <Suspense fallback={<Squelette className="mt-6" />}>
          <Liste />
        </Suspense>
      </main>
    </div>
  );
}

async function Liste() {
  await connection();
  const supabase = await createClient();
  const admin = (await monProfil())?.role === "admin";
  const [{ data, count, error }, { count: sansTel }, { count: parEmail }, { data: retires }] = await Promise.all([
    supabase
      .from("liste_du_jour")
      .select(COLONNES_DU_JOUR, { count: "exact" })
      .order("rang")
      .order("prochain_appel", { ascending: true, nullsFirst: false })
      .order("priorite", { ascending: false })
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
    admin
      ? supabase
          .from("prospects")
          .select("id, nom, metier, retire_le")
          .not("retire_le", "is", null)
          .order("retire_le", { ascending: false })
          .limit(100)
      : Promise.resolve({ data: [] as { id: string; nom: string; metier: string | null; retire_le: string }[] }),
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
  const etats = lignes.map((l) => etatAudit(l).etat);
  const prets = etats.filter((e) => e === "pret").length;
  const sansSite = etats.filter((e) => e === "sans_site").length;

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

      {lignes.length > 0 && (
        <div className="mt-4 rounded-2xl border border-amber-300 p-5 text-sm">
          <p className="font-semibold">L&apos;audit avant l&apos;appel</p>
          <p className="mt-1 text-neutral-700">
            Pour {prets} entreprise{prets > 1 ? "s" : ""} sur {lignes.length}, l&apos;audit est prêt : tu sais déjà ce qui ne va pas sur le site.
            {sansSite > 0 &&
              ` Il manque le site de ${sansSite} entreprise${sansSite > 1 ? "s" : ""} : cherche-le et ajoute-le sur la fiche, l'audit se lance tout seul.`}
          </p>
        </div>
      )}

      {((sansTel ?? 0) > 0 || (parEmail ?? 0) > 0) && (
        <ul className="mt-4 flex flex-col gap-1 text-sm text-neutral-600">
          {(sansTel ?? 0) > 0 && (
            <li>
              {sansTel} prospect{sansTel! > 1 ? "s" : ""} sans téléphone pour l&apos;instant (pas dans la
              liste). Si tu trouves leur numéro, ajoute-le sur la fiche.
            </li>
          )}
          {(parEmail ?? 0) > 0 && (
            <li>
              {parEmail} prospect{parEmail! > 1 ? "s" : ""} sans réponse après tous les essais : on ne
              les appelle plus.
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
                <th className="py-2 pr-4 font-normal">Audit</th>
                <th className="py-2 font-normal">Pourquoi aujourd&apos;hui</th>
                {admin && <th className="py-2 font-normal" />}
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
                  <td className="py-2 pr-4 whitespace-nowrap">
                    <Link
                      href={`/prospects/${l.id}#audit`}
                      className={`rounded-full px-2 py-0.5 text-xs hover:underline ${STYLE_AUDIT[etatAudit(l).etat]}`}
                    >
                      {etatAudit(l).texte}
                    </Link>
                  </td>
                  <td className="py-2">
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs ${
                        l.rang === 1 ? "bg-amber-100 text-amber-900" : "bg-neutral-100 text-neutral-700"
                      }`}
                    >
                      {motif(l)}
                    </span>
                  </td>
                  {admin && (
                    <td className="py-2 text-right">
                      <MenuPoints>
                        <form action={partager}>
                          <input type="hidden" name="id" value={l.id} />
                          <button type="submit" className={STYLE_ACTION}>
                            Mettre dans la liste partagée
                            <span className="block text-xs text-neutral-500">Un appelant pourra la prendre</span>
                          </button>
                        </form>
                        <form action={retirerDuJour}>
                          <input type="hidden" name="id" value={l.id} />
                          <button type="submit" className={`${STYLE_ACTION} text-red-700`}>
                            Retirer de la liste
                            <span className="block text-xs text-neutral-500">Plus personne ne l&apos;appellera</span>
                          </button>
                        </form>
                      </MenuPoints>
                    </td>
                  )}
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

      {admin && (retires ?? []).length > 0 && (
        <details className="mt-8 text-sm">
          <summary className="cursor-pointer text-neutral-600">
            {retires!.length} entreprise{retires!.length > 1 ? "s" : ""} retirée{retires!.length > 1 ? "s" : ""} de la
            liste
          </summary>
          <ul className="mt-2 divide-y divide-neutral-100">
            {retires!.map((r) => (
              <li key={r.id} className="flex items-center justify-between gap-4 py-2">
                <Link href={`/prospects/${r.id}`} className="hover:underline">
                  {r.nom}
                  <span className="ml-2 text-xs text-neutral-500">{r.metier ?? ""}</span>
                </Link>
                <form action={remettreDuJour}>
                  <input type="hidden" name="id" value={r.id} />
                  <button type="submit" className="rounded-lg border border-neutral-300 px-3 py-1 hover:bg-neutral-100">
                    Remettre dans la liste
                  </button>
                </form>
              </li>
            ))}
          </ul>
        </details>
      )}
    </>
  );
}
