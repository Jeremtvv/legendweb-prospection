import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Squelette } from "@/components/squelette";
import { connection } from "next/server";
import { Rafraichir } from "@/components/rafraichir";
import {
  type Bilan,
  STATUTS_RECHERCHE,
  dateCourte,
  libelleNaf,
  libelleTaille,
  libelleTranche,
  nomPropre,
  rechercheActive,
  workerEnMarche,
  zoneEpuisee,
} from "@/lib/recherches";
import { monProfil } from "@/lib/profil";
import { createClient } from "@/lib/supabase/server";

const PAR_PAGE = 100;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type Dirigeant = { nom?: string; prenoms?: string; denomination?: string; qualite?: string };
type Registre = {
  nom_complet?: string;
  tranche_effectif_salarie?: string;
  date_creation?: string;
  est_siege?: boolean;
  dirigeants?: Dirigeant[];
};

export default function RecherchePage(props: PageProps<"/recherches/[id]">) {
  return (
    <div className="flex flex-1 flex-col">
      <main className="mx-auto w-full max-w-6xl flex-1 p-8">
        <Link href="/recherches" className="text-sm text-neutral-600 hover:text-neutral-900">
          ← Toutes les recherches
        </Link>
        <Suspense fallback={<Squelette className="mt-6" />}>
          <Detail params={props.params} searchParams={props.searchParams} />
        </Suspense>
      </main>
    </div>
  );
}

async function Detail({
  params,
  searchParams,
}: Pick<PageProps<"/recherches/[id]">, "params" | "searchParams">) {
  await connection();
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const sp = await searchParams;
  const page = Math.max(1, Number.parseInt(String(sp.page ?? "1"), 10) || 1);

  const supabase = await createClient();
  const [{ data: r, error }, { data: tache }, { data: worker }, { data: bilan }, { count: trouvees }] = await Promise.all([
    supabase.from("recherches").select("*").eq("id", id).maybeSingle(),
    supabase
      .from("taches")
      .select("statut, progression, erreur, tentatives, max_tentatives")
      .eq("recherche_id", id)
      .order("cree_le", { ascending: false })
      .limit(1)
      .maybeSingle(),
    supabase.from("workers").select("vu_le").order("vu_le", { ascending: false }).limit(1).maybeSingle(),
    supabase.from("bilan_recherches").select("*").eq("recherche_id", id).maybeSingle<Bilan>(),
    supabase.from("recherches_prospects").select("prospect_id", { count: "exact", head: true }).eq("recherche_id", id),
  ]);

  if (error) {
    return (
      <p className="mt-6 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-800">
        Lecture impossible : {error.message}
      </p>
    );
  }
  if (!r) notFound();

  const admin = (await monProfil())?.role === "admin";
  // Trouvées, mais réservées par un autre appelant : elles ne s'affichent pas dans la liste.
  const ailleurs = bilan ? (trouvees ?? 0) - bilan.total : 0;
  const active = rechercheActive(r.statut);
  const progression = (tache?.progression ?? {}) as { fait?: number; total?: number; etape?: string };

  return (
    <>
      <Rafraichir actif={active} />
      <h1 className="mt-4 text-2xl font-semibold">
        {r.metier} <span className="font-normal text-neutral-500">à {r.ville}</span>
      </h1>
      <p className="mt-1 text-sm text-neutral-600">
        {r.rayon_km ? `${r.rayon_km} km autour` : "Commune seule"}
        {r.taille !== "toutes" && ` · ${libelleTaille(r.taille)}`}
        {r.niche && ` · ${r.niche}`}
        {r.codes_naf?.length ? ` · NAF ${r.codes_naf.join(", ")}` : " · recherche par mots-clés"}
        {` · lancée le ${dateCourte(r.cree_le)} par ${r.auteur_email?.split("@")[0] ?? "—"}`}
      </p>

      <div className="mt-6 flex flex-wrap items-center gap-x-8 gap-y-3 rounded-2xl border border-neutral-200 px-6 py-4">
        <Chiffre libelle="Trouvées" valeur={r.nb_trouves} />
        <Chiffre libelle="Nouvelles" valeur={r.nb_nouveaux} />
        <Chiffre libelle="Déjà connues" valeur={r.nb_connus} />
        {bilan && (
          <>
            <Chiffre libelle="Appelées" valeur={bilan.appelees} />
            <Chiffre libelle="À rappeler" valeur={bilan.a_rappeler} />
          </>
        )}
        <div className="text-sm">
          <span className={r.statut === "echouee" ? "font-medium text-red-700" : "font-medium"}>
            {STATUTS_RECHERCHE[r.statut] ?? r.statut}
          </span>
          {r.statut === "en_cours" && progression.etape && (
            <span className="block text-neutral-500">{progression.etape}</span>
          )}
          {r.statut === "terminee" && r.terminee_le && (
            <span className="block text-neutral-500">le {dateCourte(r.terminee_le)}</span>
          )}
          {zoneEpuisee(bilan ?? undefined) && (
            <span className="mt-1 block w-fit rounded-full bg-neutral-900 px-2 py-0.5 text-xs text-white">
              Zone épuisée : toutes les entreprises ont un statut final
            </span>
          )}
        </div>
      </div>

      {r.statut === "en_attente" && !workerEnMarche(worker?.vu_le) && (
        <p className="mt-4 rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-900">
          {admin
            ? "Le programme de recherche est arrêté. Lance-le sur l'ordinateur (lancer.bat) : la recherche démarrera toute seule."
            : "Ta recherche est bien enregistrée. Elle démarrera toute seule un peu plus tard : tu n'as rien à faire, reviens voir ici."}
        </p>
      )}
      {r.statut === "echouee" && (
        <p className="mt-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-800">
          {r.erreur ?? tache?.erreur ?? "Erreur inconnue."}
          {tache?.statut === "en_attente" &&
            ` Nouvel essai automatique (${tache.tentatives} sur ${tache.max_tentatives}).`}
        </p>
      )}

      {ailleurs > 0 && (
        <p className="mt-4 text-sm text-neutral-600">
          {ailleurs} entreprise{ailleurs > 1 ? "s sont déjà suivies" : " est déjà suivie"} par un autre appelant : on ne
          te les montre pas, pour que personne ne soit appelé deux fois.
        </p>
      )}
      <Entreprises rechercheId={id} page={page} />
    </>
  );
}

function Chiffre({ libelle, valeur }: { libelle: string; valeur: number }) {
  return (
    <div>
      <div className="text-2xl font-semibold tabular-nums">{valeur.toLocaleString("fr-FR")}</div>
      <div className="text-xs text-neutral-500">{libelle}</div>
    </div>
  );
}

async function Entreprises({ rechercheId, page }: { rechercheId: string; page: number }) {
  const supabase = await createClient();
  const debut = (page - 1) * PAR_PAGE;
  const { data, count, error } = await supabase
    .from("prospects")
    .select("id, nom, siren, adresse, code_naf, donnees, recherches_prospects!inner(nouveau)", {
      count: "exact",
    })
    .eq("recherches_prospects.recherche_id", rechercheId)
    .order("nom")
    .range(debut, debut + PAR_PAGE - 1);

  if (error) {
    return (
      <p className="mt-6 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-800">
        Lecture impossible : {error.message}
      </p>
    );
  }
  if (!data?.length) {
    return <p className="mt-8 text-sm text-neutral-500">Aucune entreprise pour l&apos;instant.</p>;
  }

  const total = count ?? data.length;
  const pages = Math.ceil(total / PAR_PAGE);

  return (
    <section className="mt-8">
      <h2 className="text-lg font-semibold">
        Entreprises{" "}
        <span className="font-normal text-neutral-500">
          ({total.toLocaleString("fr-FR")}
          {pages > 1 && `, page ${page} sur ${pages}`})
        </span>
      </h2>
      <div className="mt-3 overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="text-neutral-500">
            <tr>
              <th className="py-2 pr-4 font-medium">Entreprise</th>
              <th className="py-2 pr-4 font-medium">Adresse</th>
              <th className="py-2 pr-4 font-medium">Activité</th>
              <th className="py-2 pr-4 font-medium">Effectif</th>
              <th className="py-2 pr-4 font-medium">Dirigeant</th>
              <th className="py-2 font-medium">SIREN</th>
            </tr>
          </thead>
          <tbody>
            {data.map((p) => {
              const registre = ((p.donnees as { registre?: Registre })?.registre ?? {}) as Registre;
              const lien = (p.recherches_prospects as { nouveau: boolean }[])[0];
              const dirigeant = registre.dirigeants?.[0];
              const annee = registre.date_creation?.slice(0, 4);
              return (
                <tr key={p.id} className="border-t border-neutral-200 align-top">
                  <td className="py-2 pr-4">
                    <Link href={`/prospects/${p.id}`} className="font-medium underline-offset-2 hover:underline">
                      {p.nom}
                    </Link>
                    {lien && (
                      <span
                        className={`ml-2 rounded-full px-2 py-0.5 text-xs ${
                          lien.nouveau ? "bg-emerald-50 text-emerald-800" : "bg-neutral-100 text-neutral-600"
                        }`}
                      >
                        {lien.nouveau ? "Nouvelle" : "Déjà connue"}
                      </span>
                    )}
                    {registre.nom_complet && registre.nom_complet !== p.nom && (
                      <span className="block text-xs text-neutral-500">{registre.nom_complet}</span>
                    )}
                    {annee && <span className="block text-xs text-neutral-500">Créée en {annee}</span>}
                  </td>
                  <td className="py-2 pr-4">
                    {p.adresse ?? "—"}
                    {registre.est_siege === false && (
                      <span className="block text-xs text-neutral-500">Établissement secondaire</span>
                    )}
                  </td>
                  <td className="py-2 pr-4">
                    {libelleNaf(p.code_naf) ?? "—"}
                    {p.code_naf && <span className="block text-xs text-neutral-500">{p.code_naf}</span>}
                  </td>
                  <td className="py-2 pr-4 whitespace-nowrap">
                    {libelleTranche(registre.tranche_effectif_salarie)}
                  </td>
                  <td className="py-2 pr-4">
                    {dirigeant ? (
                      <>
                        {dirigeant.denomination ??
                          `${nomPropre(dirigeant.prenoms?.split(" ")[0])} ${nomPropre(dirigeant.nom)}`}
                        {dirigeant.qualite && (
                          <span className="block text-xs text-neutral-500">{dirigeant.qualite}</span>
                        )}
                      </>
                    ) : (
                      "—"
                    )}
                  </td>
                  <td className="py-2 whitespace-nowrap">
                    <a
                      href={`https://annuaire-entreprises.data.gouv.fr/entreprise/${p.siren}`}
                      target="_blank"
                      rel="noreferrer"
                      className="underline underline-offset-2 hover:text-neutral-900"
                    >
                      {p.siren}
                    </a>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {pages > 1 && (
        <nav className="mt-4 flex gap-4 text-sm">
          {page > 1 && (
            <Link href={`/recherches/${rechercheId}?page=${page - 1}`} className="underline">
              ← Page précédente
            </Link>
          )}
          {page < pages && (
            <Link href={`/recherches/${rechercheId}?page=${page + 1}`} className="underline">
              Page suivante →
            </Link>
          )}
        </nav>
      )}
    </section>
  );
}
