import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Squelette } from "@/components/squelette";
import { connection } from "next/server";
import { Icone } from "@/components/icones";
import { Ligne } from "@/components/ligne";
import { type AnalyseSite, type Registre, personneADemander, telephoneLisible } from "@/lib/fiche";
import { jourParle } from "@/lib/heure";
import { constatCourt } from "@/lib/script-appel";
import { Rafraichir } from "@/components/rafraichir";
import {
  type Bilan,
  STATUTS_PROSPECT,
  STATUTS_RECHERCHE,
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

export default function RecherchePage(props: PageProps<"/recherches/[id]">) {
  return (
    <div className="flex flex-1 flex-col">
      <main className="page">
        <Link href="/recherches" className="bouton-lien self-start">
          <Icone nom="gauche" taille={20} />
          Toutes les recherches
        </Link>
        <Suspense fallback={<Squelette />}>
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
  const [{ data: r, error }, { data: tache }, { data: worker }, { data: bilan }, { count: trouvees }, { count: numeros }] = await Promise.all([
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
    supabase
      .from("prospects")
      .select("id, recherches_prospects!inner(recherche_id)", { count: "exact", head: true })
      .eq("recherches_prospects.recherche_id", id)
      .not("telephone", "is", null),
  ]);

  if (error) {
    return (
      <p className="rounded-[20px] bg-danger-fond px-5 py-4 text-danger">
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

  const visibles = bilan?.total ?? r.nb_trouves ?? 0;
  const s = (n: number) => (n > 1 ? "s" : "");
  const part = active
    ? progression.total
      ? ((progression.fait ?? 0) / progression.total) * 100
      : 4
    : bilan?.total
      ? (bilan.appelees / bilan.total) * 100
      : 0;

  return (
    <>
      <Rafraichir actif={active} />
      <div className="flex flex-col gap-2">
        <h1>
          {active
            ? r.statut === "en_attente"
              ? "Ta recherche va démarrer"
              : `Recherche en cours : ${visibles} trouvée${s(visibles)}`
            : r.statut === "echouee"
              ? "La recherche n'a pas abouti"
              : `${visibles} entreprise${s(visibles)}, ${numeros ?? 0} numéro${s(numeros ?? 0)} trouvé${s(numeros ?? 0)}`}
        </h1>
        <p className="text-lg text-doux">
          {r.metier} à {r.ville}
          {r.rayon_km ? `, ${r.rayon_km} km autour` : ""}
          {r.taille !== "toutes" && `, ${libelleTaille(r.taille)}`}. Lancée {jourParle(r.cree_le)}
          {r.auteur_email && ` par ${nomPropre(r.auteur_email.split("@")[0])}`}.
        </p>
      </div>
      <div className="flex flex-col gap-2">
        <Ligne part={part} vide={!active && !bilan?.appelees} />
        <p className="text-base text-doux">
          {active
            ? (progression.etape ?? STATUTS_RECHERCHE[r.statut])
            : zoneEpuisee(bilan ?? undefined)
              ? "Tout est appelé ici : change de ville ou de métier."
              : bilan
                ? `${bilan.appelees} appelée${s(bilan.appelees)} sur ${bilan.total}, ${bilan.a_rappeler} à rappeler. ${r.nb_nouveaux} nouvelle${s(r.nb_nouveaux)}, ${r.nb_connus} déjà connue${s(r.nb_connus)}.`
                : STATUTS_RECHERCHE[r.statut]}
        </p>
      </div>
      {!admin && !active && (numeros ?? 0) > 0 && (
        <Link href="/appels/mode" className="bouton bouton-grand self-start">
          <Icone nom="telephone" />
          Commencer à appeler
        </Link>
      )}

      {r.statut === "en_attente" && !workerEnMarche(worker?.vu_le) && (
        <p className="rounded-[20px] bg-ambre-fond px-5 py-4 text-ambre">
          {admin
            ? "Le programme de recherche est arrêté. Lance-le sur l'ordinateur (lancer.bat) : la recherche démarrera toute seule."
            : "Ta recherche est bien enregistrée. Elle démarrera toute seule un peu plus tard : tu n'as rien à faire, reviens voir ici."}
        </p>
      )}
      {r.statut === "echouee" && (
        <p className="rounded-[20px] bg-danger-fond px-5 py-4 text-danger">
          {r.erreur ?? tache?.erreur ?? "Erreur inconnue."}
          {tache?.statut === "en_attente" &&
            ` Nouvel essai automatique (${tache.tentatives} sur ${tache.max_tentatives}).`}
        </p>
      )}

      {ailleurs > 0 && (
        <p className="text-base text-doux">
          {ailleurs} entreprise{ailleurs > 1 ? "s sont déjà suivies" : " est déjà suivie"} par un autre appelant : on ne
          te les montre pas, pour que personne ne soit appelé deux fois.
        </p>
      )}
      <Entreprises rechercheId={id} page={page} />
    </>
  );
}

async function Entreprises({ rechercheId, page }: { rechercheId: string; page: number }) {
  const supabase = await createClient();
  const debut = (page - 1) * PAR_PAGE;
  const { data, count, error } = await supabase
    .from("prospects")
    .select("id, nom, adresse, ville, domaine, telephone, statut, code_naf, donnees, recherches_prospects!inner(nouveau)", {
      count: "exact",
    })
    .eq("recherches_prospects.recherche_id", rechercheId)
    .order("nom")
    .range(debut, debut + PAR_PAGE - 1);

  if (error) {
    return (
      <p className="rounded-[20px] bg-danger-fond px-5 py-4 text-danger">
        Lecture impossible : {error.message}
      </p>
    );
  }
  if (!data?.length) {
    return <p className="rounded-3xl border-[1.5px] border-dashed border-bord p-6 text-doux">Aucune entreprise pour l&apos;instant.</p>;
  }

  const total = count ?? data.length;
  const pages = Math.ceil(total / PAR_PAGE);

  return (
    <section className="flex flex-col gap-4">
      <ul className="grid grid-cols-[repeat(auto-fit,minmax(min(480px,100%),1fr))] gap-3">
        {data.map((p) => {
          const donnees = (p.donnees ?? {}) as { registre?: Registre; site?: AnalyseSite };
          const registre = donnees.registre;
          const lien = (p.recherches_prospects as { nouveau: boolean }[])[0];
          const detail = [
            constatCourt(donnees.site, p.domaine),
            registre?.tranche_effectif_salarie !== undefined && libelleTranche(registre.tranche_effectif_salarie),
            personneADemander(registre),
          ].filter((x) => x && x !== "—");
          return (
            <li key={p.id}>
              <Link href={`/prospects/${p.id}`} className="b flex h-full min-h-24 flex-wrap items-center gap-x-4 gap-y-2 rounded-[22px] bg-carte px-5 py-4 hover:bg-actif">
                <span className="flex min-w-0 flex-[1_1_210px] flex-col gap-1">
                  <span className="text-lg leading-tight font-semibold">{nomPropre(p.nom)}</span>
                  <span className="text-[15px] leading-snug text-doux">
                    {detail.join(", ") || (libelleNaf(p.code_naf) ?? nomPropre(p.ville))}
                  </span>
                </span>
                <span className="flex flex-col gap-1 tabular-nums sm:items-end">
                  <span className={`text-[17px] font-semibold ${p.telephone ? "" : "text-doux"}`}>
                    {p.telephone ? telephoneLisible(p.telephone) : "Pas de numéro"}
                  </span>
                  <span className="text-sm text-doux">
                    {p.statut !== "a_appeler" ? (STATUTS_PROSPECT[p.statut] ?? p.statut) : lien?.nouveau === false ? "Déjà connue" : p.telephone ? "À appeler" : "À compléter sur sa fiche"}
                  </span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
      {pages > 1 && (
        <nav aria-label="Pages" className="flex items-center justify-between gap-4">
          {page > 1 ? (
            <Link href={`/recherches/${rechercheId}?page=${page - 1}`} className="bouton-2">
              Page précédente
            </Link>
          ) : (
            <span />
          )}
          <span className="text-doux">
            Page {page} sur {pages}
          </span>
          {page < pages ? (
            <Link href={`/recherches/${rechercheId}?page=${page + 1}`} className="bouton-2">
              Page suivante
            </Link>
          ) : (
            <span />
          )}
        </nav>
      )}
    </section>
  );
}
