import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { Entete } from "@/components/entete";
import { BoutonAppeler, FormulaireAppel } from "@/app/prospects/[id]/appels";
import { BlocPitch } from "@/app/prospects/[id]/pitch";
import { COLONNES_DU_JOUR, type LigneDuJour, lienModeAppel, lirePasses, motif } from "@/lib/appels";
import { type AnalyseSite, type Registre, dateJour, libelleForme, urlSite } from "@/lib/fiche";
import { STATUTS_PROSPECT, dateCourte, libelleTranche, nomPropre } from "@/lib/recherches";
import type { Pitch } from "@/lib/pitch";
import { monProfil } from "@/lib/profil";
import { createClient } from "@/lib/supabase/server";

export default function ModeAppelPage(props: PageProps<"/appels/mode">) {
  return (
    <div className="flex flex-1 flex-col">
      <Entete />
      <main className="mx-auto w-full max-w-3xl flex-1 p-8">
        <Link href="/appels" className="text-sm text-neutral-600 hover:text-neutral-900">
          ← Liste du jour
        </Link>
        <Suspense fallback={<p className="mt-6 text-neutral-500">Chargement…</p>}>
          <ProspectSuivant searchParams={props.searchParams} />
        </Suspense>
      </main>
    </div>
  );
}

async function ProspectSuivant({ searchParams }: Pick<PageProps<"/appels/mode">, "searchParams">) {
  await connection();
  const sp = await searchParams;
  const passes = lirePasses(sp.passe);
  const dernierId = lirePasses(sp.dernier)[0];
  const supabase = await createClient();
  const admin = (await monProfil())?.role === "admin";

  let requete = supabase
    .from("liste_du_jour")
    .select(COLONNES_DU_JOUR, { count: "exact" })
    .order("rang")
    .order("prochain_appel", { ascending: true, nullsFirst: false })
    .order("cree_le")
    .limit(1);
  if (passes.length) requete = requete.not("id", "in", `(${passes.join(",")})`);

  const [{ data, count, error }, { data: dernier }] = await Promise.all([
    requete,
    dernierId
      ? supabase.from("prospects").select("nom, statut").eq("id", dernierId).maybeSingle()
      : Promise.resolve({ data: null }),
  ]);

  const bandeau = dernier && (
    <p className="mt-4 rounded-lg bg-green-50 px-4 py-3 text-sm text-green-800">
      Noté pour {dernier.nom} : {STATUTS_PROSPECT[dernier.statut] ?? dernier.statut}.
    </p>
  );

  if (error) {
    return (
      <p className="mt-6 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-800">
        Lecture impossible : {error.message}
      </p>
    );
  }
  const ligne = (data?.[0] ?? null) as LigneDuJour | null;
  if (!ligne) {
    return (
      <>
        {bandeau}
        <div className="mt-6 rounded-2xl border border-neutral-200 p-8 text-center">
          <p className="text-xl font-semibold">C&apos;est fini pour aujourd&apos;hui.</p>
          <p className="mt-2 text-neutral-600">
            {passes.length
              ? "Tu as fait le tour de la liste. Les prospects passés sont toujours dans la liste du jour."
              : "Plus personne à appeler aujourd'hui."}
          </p>
          {passes.length > 0 && (
            <Link href="/appels/mode" className="mt-4 inline-block underline">
              Reprendre les prospects passés
            </Link>
          )}
        </div>
      </>
    );
  }

  const [{ data: p }, { data: appels }] = await Promise.all([
    supabase.from("prospects").select("*").eq("id", ligne.id).maybeSingle(),
    supabase
      .from("appels")
      .select("id, resultat, note, cree_le, auteur_email")
      .eq("prospect_id", ligne.id)
      .order("cree_le", { ascending: false })
      .limit(3),
  ]);
  const donnees = (p?.donnees ?? {}) as { registre?: Registre; site?: AnalyseSite; pitch?: Pitch };
  const reg = donnees.registre ?? {};
  const site = donnees.site;
  const dirigeants = (reg.dirigeants ?? [])
    .map((d) => d.denomination ?? [nomPropre(d.prenoms), nomPropre(d.nom)].filter(Boolean).join(" "))
    .filter(Boolean)
    .slice(0, 3);
  const apres = lienModeAppel([...passes, ligne.id], ligne.id);
  const restants = count ?? 1;

  return (
    <>
      {bandeau}
      <div className="mt-4 flex items-center justify-between text-sm text-neutral-500">
        <span>
          {restants} restant{restants > 1 ? "s" : ""} dans la liste
          {passes.length > 0 && ` · ${passes.length} déjà vu${passes.length > 1 ? "s" : ""}`}
        </span>
        <Link href={lienModeAppel([...passes, ligne.id])} className="underline">
          Passer ce prospect
        </Link>
      </div>

      <section className="mt-3 rounded-2xl border border-neutral-200 p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-2xl font-semibold">
              <Link href={`/prospects/${ligne.id}`} className="hover:underline">
                {ligne.nom}
              </Link>
            </h1>
            <p className="mt-1 text-sm text-neutral-600">
              {ligne.metier ?? "—"} · {nomPropre(ligne.ville) || "—"}
              {ligne.code_postal && ` (${ligne.code_postal})`}
            </p>
          </div>
          <span
            className={`rounded-full px-3 py-1 text-sm ${
              ligne.rang === 1 ? "bg-amber-100 text-amber-900" : "bg-neutral-100 text-neutral-700"
            }`}
          >
            {motif(ligne)}
          </span>
        </div>

        <div className="mt-5">
          <BoutonAppeler telephone={ligne.telephone} bloque={false} />
        </div>

        <dl className="mt-6 grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm">
          <dt className="text-neutral-500">Dirigeant</dt>
          <dd>{dirigeants.length ? dirigeants.join(", ") : <Vide />}</dd>
          <dt className="text-neutral-500">Entreprise</dt>
          <dd>
            {[
              libelleForme(reg.nature_juridique),
              reg.date_creation && `créée le ${dateJour(reg.date_creation)}`,
              reg.tranche_effectif_salarie !== undefined && libelleTranche(reg.tranche_effectif_salarie),
            ]
              .filter(Boolean)
              .join(" · ") || <Vide />}
          </dd>
          <dt className="text-neutral-500">Site</dt>
          <dd>
            {p?.domaine ? (
              <>
                <a href={urlSite(p.domaine)} target="_blank" rel="noreferrer" className="underline">
                  {p.domaine}
                </a>
                {site && !site.erreur && (
                  <span className="text-neutral-500">
                    {" "}
                    · {site.cms ?? "outil inconnu"}
                    {site.mobile === false && " · pas adapté au mobile"}
                    {site.https === false && " · pas sécurisé (http)"}
                    {site.vitesse?.score_mobile != null && ` · vitesse mobile ${site.vitesse.score_mobile}/100`}
                    {site.agence && ` · fait par ${site.agence.nom}`}
                  </span>
                )}
              </>
            ) : (
              <span className="font-medium text-amber-800">Pas de site trouvé</span>
            )}
          </dd>
        </dl>

        <div className="mt-6 rounded-lg bg-neutral-50 p-4">
          <BlocPitch key={ligne.id} prospectId={ligne.id} pitch={donnees.pitch} auto />
        </div>

        {appels && appels.length > 0 && (
          <div className="mt-6">
            <p className="text-sm font-medium">Derniers appels</p>
            <ol className="mt-2 flex flex-col gap-1 text-sm">
              {appels.map((a) => (
                <li key={a.id}>
                  <span className="font-medium">{STATUTS_PROSPECT[a.resultat] ?? a.resultat}</span>
                  <span className="text-neutral-500">
                    {" "}
                    · {dateCourte(a.cree_le)}
                    {a.auteur_email && ` · ${a.auteur_email.split("@")[0]}`}
                  </span>
                  {a.note && <p className="whitespace-pre-line text-neutral-700">{a.note}</p>}
                </li>
              ))}
            </ol>
          </div>
        )}
      </section>

      <section className="mt-6 rounded-2xl border border-neutral-200 p-6">
        <h2 className="text-lg font-semibold">Résultat de l&apos;appel</h2>
        <p className="mt-1 text-sm text-neutral-600">Un clic note le résultat et ouvre le prospect suivant.</p>
        <p className="mt-2 text-xs text-neutral-500">
          Pas de réponse ? Il reviendra dans deux jours ouvrés : l&apos;entreprise était peut-être fermée, ça vaut le coup
          de réessayer. À rappeler ? Choisis le moment qui te va, sans trop attendre pour ne pas le perdre.
        </p>
        <div className="mt-4">
          <FormulaireAppel key={ligne.id} prospectId={ligne.id} suivant={apres} admin={admin} />
        </div>
        {!admin && (
          <p className="mt-4 text-sm text-neutral-600">
            Prospect chaud ?{" "}
            <Link href={`/prospects/${ligne.id}#transmettre`} className="font-medium underline">
              Transmets-le aux admins depuis sa fiche
            </Link>
            , ce sont eux qui concluent. Il reste à ton nom pour ta commission.
          </p>
        )}
      </section>
    </>
  );
}

function Vide() {
  return <span className="text-neutral-400">—</span>;
}
