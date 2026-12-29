import Link from "next/link";
import { Suspense } from "react";
import { Squelette } from "@/components/squelette";
import { connection } from "next/server";
import { AnnulerAppel, BoutonAppeler, FormulaireAppel } from "@/app/(app)/prospects/[id]/appels";
import { FormulaireRelais } from "@/app/(app)/prospects/[id]/relais";
import { Icone } from "@/components/icones";
import { Ligne } from "@/components/ligne";
import { EtiquetteHoraires } from "@/components/ligne-horaires";
import { ScriptAppel } from "@/components/script-appel";
import { PersonneAAppeler } from "@/components/personne-a-appeler";
import { QuiJAppelle } from "@/components/qui-jappelle";
import { BlocDossier } from "@/components/bloc-dossier";
import type { Dossier } from "@/lib/dossier";
import { COLONNES_DU_JOUR, type LigneDuJour, lienModeAppel, lirePasses, motif } from "@/lib/appels";
import { type AnalyseSite, type Registre, type Saisie, personneADemander, sourceNumero, urlSite } from "@/lib/fiche";
import { jourParle, momentParle } from "@/lib/heure";
import { constatsDuSite, objectionsAppel, scriptAppel } from "@/lib/script-appel";
import { STATUTS_CHAUDS, STATUTS_PROSPECT, libelleTranche, nomPropre } from "@/lib/recherches";
import type { Pitch } from "@/lib/pitch";
import { monProfil } from "@/lib/profil";
import { createClient } from "@/lib/supabase/server";

export default function ModeAppelPage(props: PageProps<"/appels/mode">) {
  return (
    <Suspense
      fallback={
        <main className="page">
          <Squelette className="mt-6" />
        </main>
      }
    >
      <ProspectSuivant searchParams={props.searchParams} />
    </Suspense>
  );
}

// La barre du mode appel : quitter, où on en est dans la liste, l'heure, passer.
function Barre({ rang, total, passer }: { rang?: number; total?: number; passer?: string }) {
  return (
    <header className="mx-auto flex w-full max-w-[1440px] flex-wrap items-center gap-x-8 gap-y-3 px-4 py-4 sm:px-8 sm:py-5">
      <Link href="/tableau-de-bord" className="bouton-2 pr-[18px]! pl-3.5!">
        <Icone nom="gauche" taille={20} />
        Quitter
      </Link>
      {rang && total ? (
        <div className="order-last flex w-full items-center gap-4 sm:order-none sm:w-auto sm:flex-[1_1_300px] sm:gap-5">
          <span className="text-base font-semibold whitespace-nowrap tabular-nums">
            {rang} sur {total}
          </span>
          <Ligne part={(rang / total) * 100} className="flex-1" />
        </div>
      ) : (
        <span className="flex-1" />
      )}
      <span className="hidden md:block">
        <EtiquetteHoraires />
      </span>
      {passer && (
        <Link href={passer} className="bouton-2 ml-auto sm:ml-0">
          Passer
        </Link>
      )}
    </header>
  );
}

async function ProspectSuivant({ searchParams }: Pick<PageProps<"/appels/mode">, "searchParams">) {
  await connection();
  const sp = await searchParams;
  const passes = lirePasses(sp.passe);
  const dernierId = lirePasses(sp.dernier)[0];
  const supabase = await createClient();
  const profil = await monProfil();
  const admin = profil?.role === "admin";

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
      <>
        <Barre />
        <main className="flex flex-1 items-start justify-center px-4 pt-2 pb-16 sm:px-8">
          <section className="carte-verte suivante w-full max-w-[860px] sm:p-12!">
            {!transmis && <Eclats />}
            <h1 className="sm:text-[52px]!">
              {transmis ? `${nomPropre(dernier.nom)} est transmis` : `Bravo, ${nomPropre(dernier.nom)} est partant !`}
            </h1>
            <p className="max-w-[620px] text-[19px] leading-normal text-encre-douce">
              {transmis
                ? "Kylian et Jerem prennent la suite. Tu peux suivre où ça en est dans tes rappels, en bas de la page."
                : `Transmets-le maintenant : Kylian ou Jerem le rappelle et conclut. Il reste à ton nom${profil?.role === "stagiaire" ? "" : " pour ta commission"}.`}
            </p>
            {!transmis && <FormulaireRelais prospectId={dernier.id} resume={appel?.note ?? ""} />}
            <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
              <Link href={lienModeAppel(passes, transmis ? undefined : dernier.id)} className={transmis ? "bouton bouton-grand" : "bouton-2 min-h-[60px]!"}>
                {transmis ? "Appeler le suivant" : "Plus tard, au suivant"}
              </Link>
              {!transmis && (
                <AnnulerAppel prospectId={dernier.id} retour={lienModeAppel(passes.filter((x) => x !== dernier.id))} />
              )}
            </div>
          </section>
        </main>
      </>
    );
  }

  const bandeau = dernier && (
    <>
      <span className="entre flex items-center gap-2.5">
        <Icone nom="coche" className="text-vert" />
        {nomPropre(dernier.nom)} : {(STATUTS_PROSPECT[dernier.statut] ?? dernier.statut).toLowerCase()}.
      </span>
      {dernier.statut !== "ne_plus_contacter" && (
        <AnnulerAppel prospectId={dernier.id} retour={lienModeAppel(passes.filter((x) => x !== dernier.id))} />
      )}
    </>
  );

  if (error) {
    return (
      <>
        <Barre />
        <main className="page">
          <p className="rounded-[20px] bg-danger-fond px-5 py-4 text-danger">La liste n&apos;a pas pu être lue : {error.message}</p>
        </main>
      </>
    );
  }
  const ligne = (data?.[0] ?? null) as LigneDuJour | null;
  if (!ligne) {
    return (
      <>
        <Barre />
        <main className="flex flex-1 flex-col items-center gap-5 px-4 pt-2 pb-16 sm:px-8">
          {bandeau && <div className="flex w-full max-w-[860px] flex-wrap items-center justify-between gap-3 text-[17px]">{bandeau}</div>}
          <PersonneAAppeler passes={passes.length > 0} admin={admin} />
        </main>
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
  const donnees = (p?.donnees ?? {}) as { registre?: Registre; site?: AnalyseSite; saisie?: { telephone?: Saisie }; sources?: { telephone?: Saisie }; pitch?: Pitch; dossier?: Dossier };
  const reg = donnees.registre;
  const apres = lienModeAppel([...passes, ligne.id], ligne.id);
  const restants = count ?? 1;
  const domaine = (p?.domaine as string | null) ?? null;
  const personne = personneADemander(reg);
  const numero = sourceNumero(ligne.telephone, donnees);
  const constats = constatsDuSite(donnees.site);
  const faits = [
    [
      reg?.tranche_effectif_salarie !== undefined && libelleTranche(reg.tranche_effectif_salarie),
      reg?.date_creation && `depuis ${reg.date_creation.slice(0, 4)}`,
    ]
      .filter(Boolean)
      .join(", "),
    domaine ? (constats[0]?.texte.replace(/^Votre site/, "Son site").replace(/ de vous\./, " d'elle.") ?? null) : "Pas de site trouvé",
    numero && `Numéro trouvé : ${numero}`,
  ].filter((x): x is string => !!x);
  const derniereNote = appels?.find((a) => a.note);

  return (
    <>
      <Barre rang={passes.length + 1} total={passes.length + restants} passer={lienModeAppel([...passes, ligne.id])} />
      <main key={ligne.id} className={`mx-auto flex w-full max-w-[1440px] flex-1 flex-col gap-5 px-4 pt-1 pb-6 sm:px-8 ${passes.length ? "suivante" : "entre"}`}>
        <div className="flex flex-1 flex-wrap items-stretch gap-5">
          <section aria-label="Qui tu appelles" className="carte-verte flex-[1_1_360px] rounded-[28px]! sm:p-8!">
            <span className="pastille self-start">{motif(ligne)}</span>
            <div className="flex flex-col gap-2.5">
              <span className="text-[17px] font-medium text-encre-douce">Demande</span>
              <h1 className="sm:text-[52px]!">{personne ?? "Le ou la responsable"}</h1>
              <span className="text-xl leading-snug font-medium">
                {nomPropre(ligne.nom)}
                {ligne.ville && `, ${nomPropre(ligne.ville)}`}
              </span>
            </div>
            <ul className="flex flex-col gap-2 text-[17px] leading-snug text-encre-douce">
              {faits.map((f) => (
                <li key={f} className="flex gap-3">
                  <span aria-hidden className="mt-2 size-2 shrink-0 rounded-full bg-encre" />
                  <span>{f}</span>
                </li>
              ))}
              {domaine && (
                <li className="flex gap-3">
                  <span aria-hidden className="mt-2 size-2 shrink-0 rounded-full bg-encre" />
                  <a href={urlSite(domaine)} target="_blank" rel="noreferrer" className="break-all underline underline-offset-4">
                    {domaine}
                  </a>
                </li>
              )}
            </ul>
            <div className="mt-auto flex flex-col gap-3.5">
              {derniereNote && (
                <p className="line-clamp-5 text-[17px] leading-normal text-pretty whitespace-pre-line">
                  <span className="font-semibold">{jourParle(derniereNote.cree_le).replace(/^./, (c) => c.toUpperCase())} : </span>
                  {derniereNote.note}
                </p>
              )}
              <BoutonAppeler telephone={ligne.telephone} bloque={false} grand />
            </div>
          </section>

          <ScriptAppel
            key={ligne.id}
            prospectId={ligne.id}
            etapes={scriptAppel({
              pitch: donnees.pitch,
              prenom: profil?.nom?.split(" ")[0] || "…",
              personne,
              site: donnees.site,
              domaine,
              rappel: ligne.statut === "a_rappeler",
            })}
            objections={objectionsAppel(donnees.pitch)}
            aPreparer={!donnees.pitch}
            refaire={!!donnees.pitch && !donnees.dossier}
          />
        </div>

        <details className="carte group py-0!">
          <summary className="flex min-h-16 cursor-pointer list-none items-center justify-between gap-4 text-[17px] font-semibold">
            Tout savoir sur cette entreprise
            <Icone nom="bas" className="text-vert transition-transform duration-200 group-open:rotate-180" />
          </summary>
          <div className="flex flex-col gap-8 pt-2 pb-7">
            <QuiJAppelle domaine={domaine} registre={reg} site={donnees.site} numero={numero} />
            {donnees.dossier && <BlocDossier dossier={donnees.dossier} nom={ligne.nom} ville={ligne.ville} />}
            {donnees.pitch?.repondeur && (
              <div>
                <h2 className="t-petit">Si tu tombes sur le répondeur</h2>
                <p className="mt-1 max-w-3xl text-base text-doux">{donnees.pitch.repondeur}</p>
              </div>
            )}
            {appels && appels.length > 0 && (
              <div>
                <h2 className="t-petit">Derniers appels</h2>
                <ol className="mt-2 flex flex-col gap-2 text-base">
                  {appels.map((a) => (
                    <li key={a.id}>
                      <span className="font-medium">{STATUTS_PROSPECT[a.resultat] ?? a.resultat}</span>
                      <span className="text-doux">
                        , {momentParle(a.cree_le)}
                        {a.auteur_email && `, par ${nomPropre(a.auteur_email.split("@")[0])}`}
                      </span>
                      {a.note && <p className="whitespace-pre-line text-doux">{a.note}</p>}
                    </li>
                  ))}
                </ol>
              </div>
            )}
            <Link href={`/prospects/${ligne.id}`} className="bouton-2 self-start">
              Ouvrir sa fiche
            </Link>
          </div>
        </details>
      </main>

      {/* Toujours à l'écran, où qu'on en soit dans la page : on note le résultat sans la parcourir. */}
      <section
        aria-label="Résultat de l'appel"
        className="sticky bottom-0 z-20 mx-auto w-full max-w-[1440px] rounded-t-[28px] bg-carte px-4 pt-3 pb-[max(16px,env(safe-area-inset-bottom))] shadow-[0_-12px_0_var(--background)] sm:px-8 sm:pt-4 sm:pb-6"
      >
        <FormulaireAppel
          key={ligne.id}
          prospectId={ligne.id}
          suivant={apres}
          chaud={lienModeAppel([...passes, ligne.id], ligne.id, true)}
          fixe
          admin={admin}
          dernier={bandeau || undefined}
        />
      </section>
    </>
  );
}

// Le petit éclat de joie quand quelqu'un dit oui : 300 ms, une seule fois.
function Eclats() {
  return (
    <div aria-hidden className="relative size-[72px]">
      {Array.from({ length: 12 }, (_, k) => (
        <span
          key={k}
          className={`eclat absolute top-[30px] left-[30px] size-3 rounded-full ${k % 3 ? "bg-encre" : "bg-[#b87420]"}`}
          style={{ "--x": `${Math.round(Math.cos(k * 0.52) * 110)}px`, "--y": `${Math.round(Math.sin(k * 0.52) * 90)}px` } as React.CSSProperties}
        />
      ))}
      <span className="surgit relative flex size-[72px] items-center justify-center rounded-3xl bg-encre text-vert">
        <Icone nom="coche" taille={38} />
      </span>
    </div>
  );
}
