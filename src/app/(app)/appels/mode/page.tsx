import Link from "next/link";
import { Suspense } from "react";
import { Squelette } from "@/components/squelette";
import { connection } from "next/server";
import { AnnulerAppel, BoutonAppeler, FormulaireAppel } from "@/app/(app)/prospects/[id]/appels";
import { FormulaireRelais } from "@/app/(app)/prospects/[id]/relais";
import { Objections } from "@/components/objections";
import { QuiJAppelle } from "@/components/qui-jappelle";
import { BlocPitch } from "@/app/(app)/prospects/[id]/pitch";
import { COLONNES_DU_JOUR, type LigneDuJour, lienModeAppel, lirePasses, motif } from "@/lib/appels";
import { type AnalyseSite, type Registre, type Saisie, sourceNumero } from "@/lib/fiche";
import { STATUTS_CHAUDS, STATUTS_PROSPECT, dateCourte, nomPropre } from "@/lib/recherches";
import type { Pitch } from "@/lib/pitch";
import { BlocAudit } from "@/components/bloc-audit";
import { monProfil } from "@/lib/profil";
import { createClient } from "@/lib/supabase/server";

export default function ModeAppelPage(props: PageProps<"/appels/mode">) {
  return (
    <div className="flex flex-1 flex-col">
      <main className="mx-auto w-full max-w-3xl flex-1 p-8">
        <Link href="/appels" className="text-sm text-neutral-600 hover:text-neutral-900">
          ← Appels du jour
        </Link>
        <Suspense fallback={<Squelette className="mt-6" />}>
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
    .order("priorite", { ascending: false })
    .order("cree_le")
    .limit(1);
  if (passes.length) requete = requete.not("id", "in", `(${passes.join(",")})`);

  const [{ data, count, error }, { data: dernier }] = await Promise.all([
    requete,
    dernierId
      ? supabase.from("prospects").select("id, nom, statut").eq("id", dernierId).maybeSingle()
      : Promise.resolve({ data: null }),
  ]);

  // Juste après un « Intéressé » : on propose de transmettre avant de passer au suivant.
  if (sp.chaud && dernier && !admin) {
    const transmis = !STATUTS_CHAUDS.includes(dernier.statut);
    const { data: appel } = await supabase
      .from("appels")
      .select("note")
      .eq("prospect_id", dernier.id)
      .not("note", "is", null)
      .order("cree_le", { ascending: false })
      .limit(1)
      .maybeSingle();
    return (
      <section className="mt-6 rounded-2xl border border-emerald-300 p-6">
        <h1 className="text-xl font-semibold">
          {transmis ? `${dernier.nom} est transmis` : `Bravo, ${dernier.nom} est intéressé`}
        </h1>
        <p className="mt-1 text-sm text-neutral-600">
          {transmis
            ? "Les responsables prennent la suite. Tu peux suivre où ça en est dans « Mes transmis »."
            : "Tu peux le transmettre maintenant aux responsables, qui le rappellent et concluent : il reste à ton nom pour ta commission. Sinon, il t'attend dans « Mes prospects chauds »."}
        </p>
        {!transmis && (
          <div className="mt-5">
            <FormulaireRelais prospectId={dernier.id} resume={appel?.note ?? ""} />
          </div>
        )}
        <div className="mt-6 flex flex-wrap items-center gap-5 border-t border-neutral-200 pt-5">
          <Link
            href={lienModeAppel(passes, transmis ? undefined : dernier.id)}
            className={`rounded-lg px-5 py-2.5 text-sm font-medium ${
              transmis ? "bg-emerald-700 text-white hover:bg-emerald-800" : "border border-neutral-300 hover:bg-neutral-50"
            }`}
          >
            {transmis ? "Prospect suivant" : "Plus tard, prospect suivant"}
          </Link>
          {!transmis && (
            <AnnulerAppel prospectId={dernier.id} retour={lienModeAppel(passes.filter((x) => x !== dernier.id))} />
          )}
        </div>
      </section>
    );
  }

  const bandeau = dernier && (
    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg bg-green-50 px-4 py-3 text-sm text-green-800">
      <span>
        Noté pour {dernier.nom} : {STATUTS_PROSPECT[dernier.statut] ?? dernier.statut}.
      </span>
      {dernier.statut !== "ne_plus_contacter" && (
        <AnnulerAppel prospectId={dernier.id} retour={lienModeAppel(passes.filter((x) => x !== dernier.id))} />
      )}
    </div>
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
              ? "Tu as fait le tour de la liste. Les prospects passés sont toujours dans les appels du jour."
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

  const [{ data: p }, { data: appels }, { data: tacheSite }] = await Promise.all([
    supabase.from("prospects").select("*").eq("id", ligne.id).maybeSingle(),
    supabase
      .from("appels")
      .select("id, resultat, note, cree_le, auteur_email")
      .eq("prospect_id", ligne.id)
      .order("cree_le", { ascending: false })
      .limit(3),
    supabase
      .from("taches")
      .select("statut, erreur, progression")
      .eq("prospect_id", ligne.id)
      .eq("type", "site")
      .order("cree_le", { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);
  const auditEnCours = tacheSite?.statut === "en_attente" || tacheSite?.statut === "en_cours";
  const donnees = (p?.donnees ?? {}) as { registre?: Registre; site?: AnalyseSite; saisie?: { telephone?: Saisie }; sources?: { telephone?: Saisie }; pitch?: Pitch };
  const reg = donnees.registre;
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

        <div className="mt-6">
          <QuiJAppelle domaine={p?.domaine ?? null} registre={reg} site={donnees.site} numero={sourceNumero(ligne.telephone, donnees)} />
        </div>

        <div className="mt-6 rounded-lg border border-amber-300 p-4">
          <BlocAudit key={ligne.id} prospectId={ligne.id} domaine={p?.domaine ?? null} site={donnees.site} tache={tacheSite} />
        </div>

        <div className="mt-6 rounded-lg bg-neutral-50 p-4">
          <BlocPitch key={ligne.id} prospectId={ligne.id} pitch={donnees.pitch} auditLe={donnees.site?.date} auto={!auditEnCours} />
          <details className="mt-5">
            <summary className="cursor-pointer text-sm font-medium">Toutes les réponses aux objections</summary>
            <div className="mt-3">
              <Objections />
            </div>
          </details>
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
        <p className="mt-1 text-sm text-neutral-600">Une fois noté, le prospect suivant s&apos;ouvre tout seul.</p>
        <div className="mt-4">
          <FormulaireAppel
            key={ligne.id}
            prospectId={ligne.id}
            suivant={apres}
            chaud={lienModeAppel([...passes, ligne.id], ligne.id, true)}
            admin={admin}
          />
        </div>
      </section>
    </>
  );
}
