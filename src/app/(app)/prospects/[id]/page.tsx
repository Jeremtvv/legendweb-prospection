import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Icone } from "@/components/icones";
import { Squelette } from "@/components/squelette";
import { connection } from "next/server";
import {
  type AnalyseSite,
  type Registre,
  type Saisie,
  dateJour,
  euros,
  libelleCategorie,
  libelleForme,
  sourceNumero,
  telephoneLisible,
} from "@/lib/fiche";
import {
  STATUTS_CHAUDS,
  STATUTS_PROSPECT,
  dateCourte,
  estSuivie,
  ilYaMoinsDe,
  libelleNaf,
  libelleTranche,
  nomPropre,
} from "@/lib/recherches";
import type { Pitch } from "@/lib/pitch";
import { createClient } from "@/lib/supabase/server";
import { AnnulerAppel, BoutonAppeler, FormulaireAppel } from "./appels";
import { ChangerDate, FormulaireRelais } from "./relais";
import { Objections } from "@/components/objections";
import { QuiJAppelle } from "@/components/qui-jappelle";
import { Fil } from "@/components/fil";
import { NoteRelais } from "@/components/fiche-relais";
import { Parcours } from "@/components/parcours";
import type { Relais } from "@/lib/relais";
import { FormulaireContact } from "./contact";
import { ExportClient } from "./export";
import { monProfil } from "@/lib/profil";
import { ActionsAdminProspect } from "@/app/(app)/liste-partagee/actions-prospect";
import { BlocDossier } from "@/components/bloc-dossier";
import type { Dossier } from "@/lib/dossier";
import { BlocPitch } from "./pitch";
import { Questions, type QuestionPosee } from "./questions";
import { questionsActives } from "@/lib/questions";
import { FormulaireSignature } from "./signature";
import { BlocSite } from "./site";
import { dateFr } from "@/lib/commissions";

type RechercheLiee = {
  id: string;
  metier: string;
  ville: string;
  rayon_km: number;
  cree_le: string;
  auteur_email: string | null;
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default function FichePage(props: PageProps<"/prospects/[id]">) {
  return (
    <div className="flex flex-1 flex-col">
      <main className="page-texte">
        <Link href="/prospects" className="bouton-lien">
          <Icone nom="gauche" taille={20} />
          Toutes les entreprises
        </Link>
        <Suspense fallback={<Squelette className="mt-6" />}>
          <Fiche params={props.params} />
        </Suspense>
      </main>
    </div>
  );
}

async function Fiche({ params }: Pick<PageProps<"/prospects/[id]">, "params">) {
  await connection();
  const { id } = await params;
  if (!UUID.test(id)) notFound();

  const supabase = await createClient();
  const [{ data: p, error }, { data: liens }, { data: tacheSite }, { data: appels }, { data: relais }, profil] = await Promise.all([
    supabase.from("prospects").select("*").eq("id", id).maybeSingle(),
    supabase
      .from("recherches_prospects")
      .select("nouveau, recherches(id, metier, ville, rayon_km, cree_le, auteur_email)")
      .eq("prospect_id", id),
    supabase
      .from("taches")
      .select("statut, erreur, progression")
      .eq("prospect_id", id)
      .eq("type", "site")
      .order("cree_le", { ascending: false })
      .limit(1)
      .maybeSingle(),
    supabase
      .from("appels")
      .select("id, resultat, note, rappel_le, auteur_email, cree_le")
      .eq("prospect_id", id)
      .order("cree_le", { ascending: false })
      .limit(50),
    supabase.from("relais").select("*").eq("prospect_id", id).maybeSingle(),
    monProfil(),
  ]);
  const admin = profil?.role === "admin";
  const r = relais as Relais | null;
  // La conversation d'un prospect se tient avec l'appelant qui le suit.
  const [{ data: dernierMessage }, { data: membres }, { data: plans }, { data: contrat }] = await Promise.all([
    supabase.from("messages").select("appelant_email").eq("prospect_id", id).order("cree_le", { ascending: false }).limit(1).maybeSingle(),
    admin ? supabase.from("equipe").select("email, nom, role").order("nom") : Promise.resolve({ data: [] }),
    admin ? supabase.from("plans").select("id, nom, prix_mensuel, commission_premier_mois, commission_mensuelle").eq("actif", true).order("ordre") : Promise.resolve({ data: [] }),
    admin
      ? supabase.from("contrats").select("id, appelant_email, plan_nom, signe_le, par_stagiaire").eq("prospect_id", id).is("resilie_le", null).maybeSingle()
      : Promise.resolve({ data: null }),
  ]);
  // La commission va à l'appelant qui a transmis, sinon au dernier qui a appelé l'entreprise.
  // S'il est devenu responsable depuis, il garde la commission de ce qu'il a transmis.
  const appelants = (membres ?? []).filter((m) => m.role !== "admin" || m.email === r?.appelant_email.toLowerCase());
  const propose =
    [r?.appelant_email, ...(appels ?? []).map((a) => a.auteur_email)]
      .map((e) => e?.toLowerCase())
      .find((e) => appelants.some((m) => m.email === e)) ?? "";
  const appelantDuProspect = r?.appelant_email ?? dernierMessage?.appelant_email ?? null;

  if (error) {
    return (
      <p className="mt-6 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-800">
        Lecture impossible : {error.message}
      </p>
    );
  }
  if (!p) notFound();

  // Même téléphone ou même site qu'une autre fiche, ou présent dans la liste « ne plus contacter ».
  const criteres = [
    p.telephone && `telephone.eq.${p.telephone}`,
    p.domaine && `domaine.eq."${p.domaine}"`,
  ].filter(Boolean) as string[];
  const [{ data: jumeaux }, { data: opposee }] = await Promise.all([
    criteres.length
      ? supabase.from("prospects").select("id, nom").or(criteres.join(",")).neq("id", id).limit(5)
      : Promise.resolve({ data: [] as { id: string; nom: string }[] }),
    supabase.rpc("est_opposee", { siren_: p.siren, telephone_: p.telephone, domaine_: p.domaine }),
  ]);

  const donnees = (p.donnees ?? {}) as {
    registre?: Registre;
    saisie?: { telephone?: Saisie; site?: Saisie };
    sources?: { telephone?: Saisie & { url?: string } };
    site?: AnalyseSite;
    pitch?: Pitch;
    dossier?: Dossier;
  };
  // Dans la sélection des responsables : la suivante à appeler, pour enchaîner.
  const { data: suivante } =
    admin && p.selection_rang
      ? await supabase
          .from("prospects")
          .select("id")
          .gt("selection_rang", p.selection_rang)
          .eq("statut", "a_appeler")
          .order("selection_rang")
          .limit(1)
          .maybeSingle()
      : { data: null };
  // null pour un appelant : la zone de questions n'existe pas pour lui.
  const { data: questions } = admin
    ? await supabase.from("questions_fiche").select("id, question, reponse").eq("prospect_id", id).not("reponse", "is", null).order("cree_le")
    : { data: null };
  const reg = donnees.registre ?? {};
  const saisie = donnees.saisie ?? {};
  // Téléphone trouvé tout seul (sur le site de l'entreprise, puis Google).
  const telTrouve = donnees.sources?.telephone;
  const recherches = (liens ?? [])
    .map((l) => ({ nouveau: l.nouveau, r: l.recherches as unknown as RechercheLiee | null }))
    .filter((l): l is { nouveau: boolean; r: RechercheLiee } => l.r !== null)
    .sort((a, b) => b.r.cree_le.localeCompare(a.r.cree_le));

  const transmis = ["a_conclure", "conclu", "client"].includes(p.statut);
  const chaud = STATUTS_CHAUDS.includes(p.statut);
  // Erreur de clic : le dernier appel s'annule pendant 10 minutes, par la personne qui l'a noté.
  const dernier = appels?.[0];
  const annulable =
    !!dernier &&
    dernier.resultat === p.statut &&
    dernier.auteur_email?.toLowerCase() === profil?.email &&
    ["pas_de_reponse", "a_rappeler", ...STATUTS_CHAUDS, "refus", "hors_cible"].includes(p.statut) &&
    ilYaMoinsDe(dernier.cree_le, 10);
  const bloque = p.statut === "ne_plus_contacter" || opposee === true;
  const site = saisie.site?.valeur ?? (p.domaine as string | null) ?? "";
  const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
    [p.nom, p.adresse].filter(Boolean).join(" "),
  )}`;

  return (
    <>
      {admin && p.selection_rang && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-sm">
          <Link href="/selection" className="underline">
            Notre sélection, n° {p.selection_rang}
          </Link>
          {suivante && (
            <Link href={`/prospects/${suivante.id}`} className="underline">
              Suivante à appeler →
            </Link>
          )}
        </div>
      )}
      <div className="mt-4 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">{nomPropre(p.nom)}</h1>
          {reg.nom_complet && reg.nom_complet !== p.nom && (
            <p className="text-neutral-600">{reg.nom_complet}</p>
          )}
          <p className="mt-1 text-sm text-neutral-600">
            {p.metier ?? libelleNaf(p.code_naf) ?? "—"} · {nomPropre(p.ville) || "—"}
            {p.code_postal && ` (${p.code_postal})`}
          </p>
        </div>
        <div className="flex flex-col items-end gap-2">
          <span className="rounded-full bg-neutral-100 px-3 py-1 text-sm">
            {STATUTS_PROSPECT[p.statut] ?? p.statut}
          </span>
          {!admin && !transmis && !bloque && estSuivie(p) && (
            <span className="text-sm text-neutral-600">Réservée à toi jusqu&apos;au {dateCourte(p.reserve_jusqu_au)}</span>
          )}
          {admin && <ActionsAdminProspect p={p} membres={membres ?? []} />}
        </div>
      </div>

      {bloque && (
        <p className="mt-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-800">
          Cette entreprise est dans la liste « ne plus contacter ». Ne pas l&apos;appeler : le blocage est
          définitif, même si elle réapparaît dans une recherche.
        </p>
      )}

      {/* Dans l'ordre d'un appel : qui j'appelle, ce que je dis, ce que je réponds, le résultat. */}
      <section className="mt-6 rounded-2xl border border-neutral-200 p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <h2 className="text-lg font-semibold">Qui j&apos;appelle</h2>
          <BoutonAppeler telephone={p.telephone} bloque={bloque} />
        </div>
        <div className="mt-4">
          <QuiJAppelle domaine={site || null} registre={reg} site={donnees.site} numero={sourceNumero(p.telephone, donnees)} />
        </div>
        {!bloque && p.prochain_appel && (
          <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-neutral-600">
            <span>
              Prochain appel : <span className="font-medium text-neutral-900">{dateCourte(p.prochain_appel)}</span>
              {p.statut === "pas_de_reponse" &&
                (p.essais_sans_reponse >= 3
                  ? " (dernier essai, deux mois après)"
                  : ` (${p.essais_sans_reponse} essai${p.essais_sans_reponse > 1 ? "s" : ""} sans réponse sur 3)`)}
            </span>
            <ChangerDate prospectId={p.id} />
          </div>
        )}
        {!bloque && p.canal === "email" && (
          <p className="mt-4 text-sm text-neutral-600">Tous les essais sont restés sans réponse : on ne l&apos;appelle plus.</p>
        )}
        {!bloque && (
          <details className="mt-4 text-sm" open={!p.telephone}>
            <summary className="cursor-pointer text-neutral-600">
              {p.telephone ? "Corriger le téléphone ou le site" : "Ajouter le téléphone ou le site"}
            </summary>
            <FormulaireContact
              key={`${p.telephone ?? ""}|${site}`}
              prospectId={p.id}
              telephone={telephoneLisible(p.telephone)}
              site={site}
            />
            {(saisie.telephone || saisie.site || telTrouve) && (
              <ul className="mt-3 text-xs text-neutral-500">
                {saisie.telephone && <li>Téléphone : {origine(saisie.telephone)}</li>}
                {!saisie.telephone && telTrouve && telTrouve.valeur === p.telephone && (
                  <li>Téléphone : {origine(telTrouve)}</li>
                )}
                {saisie.site && <li>Site : {origine(saisie.site)}</li>}
              </ul>
            )}
          </details>
        )}
        {jumeaux && jumeaux.length > 0 && (
          <div className="mt-4 rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-900">
            Même téléphone ou même site que :
            <ul className="mt-1">
              {jumeaux.map((j) => (
                <li key={j.id}>
                  <Link href={`/prospects/${j.id}`} className="font-medium underline">
                    {nomPropre(j.nom)}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      {!bloque && donnees.dossier && (
        <section className="mt-6 rounded-2xl border border-neutral-200 p-6">
          <BlocDossier dossier={donnees.dossier} nom={p.nom} ville={p.ville} />
        </section>
      )}

      {!bloque && questions && (
        <section className="mt-6 rounded-2xl border border-neutral-200 p-6">
          <Questions prospectId={p.id} posees={questions as QuestionPosee[]} active={questionsActives()} />
        </section>
      )}

      {!bloque && (
        <section className="mt-6 rounded-2xl border border-neutral-200 p-6">
          <BlocPitch prospectId={p.id} pitch={donnees.pitch} prepare={!!donnees.dossier} />
          <details className="mt-6">
            <summary className="cursor-pointer font-medium">Toutes les réponses aux objections</summary>
            <div className="mt-3">
              <Objections />
            </div>
          </details>
        </section>
      )}

      {!bloque && (admin || !transmis) && (
        <section className="mt-6 rounded-2xl border border-neutral-200 p-6">
          <h2 className="text-lg font-semibold">Résultat de l&apos;appel</h2>
          <div className="mt-4">
            <FormulaireAppel prospectId={p.id} admin={admin} />
          </div>
          {annulable && (
            <p className="mt-4">
              <AnnulerAppel prospectId={p.id} />
            </p>
          )}
        </section>
      )}

      {admin && !bloque && (
        <section className="mt-6 rounded-2xl border border-neutral-200 p-6">
          <h2 className="text-lg font-semibold">Client signé</h2>
          {contrat ? (
            <p className="mt-2 text-sm text-neutral-600">
              Plan {contrat.plan_nom}, signé le {dateFr(contrat.signe_le)}. {contrat.par_stagiaire ? "Trouvé par" : "Commission pour"}{" "}
              {(membres ?? []).find((m) => m.email === contrat.appelant_email.toLowerCase())?.nom ?? contrat.appelant_email}.
            </p>
          ) : (
            <>
              <p className="mt-1 mb-4 text-sm text-neutral-600">
                À remplir quand l&apos;entreprise a signé, même si elle s&apos;est inscrite seule après son audit.
                L&apos;appelant est prévenu, et sa commission va dans sa cagnotte. Un stagiaire est prévenu aussi, sans commission.
              </p>
              <FormulaireSignature prospectId={p.id} client={nomPropre(p.nom) || "Cette entreprise"} appelants={appelants} propose={propose} plans={plans ?? []} />
            </>
          )}
        </section>
      )}

      {!admin && !bloque && !transmis && (
        <section
          id="transmettre"
          className={`mt-6 scroll-mt-28 rounded-2xl border p-6 ${chaud ? "border-emerald-300" : "border-neutral-200"}`}
        >
          <details open={chaud}>
            <summary className="cursor-pointer text-lg font-semibold">Transmettre aux responsables</summary>
            <p className="mt-1 text-sm text-neutral-600">
              Il est vraiment intéressé ? Les responsables le rappellent et concluent, et il reste à ton nom
              {profil?.role === "stagiaire" ? "" : " pour ta commission"}. Ta note évite de lui faire tout répéter.
            </p>
            <div className="mt-4">
              <FormulaireRelais prospectId={p.id} resume={appels?.find((a) => a.note)?.note ?? ""} />
            </div>
          </details>
        </section>
      )}

      {r && (
        <section className="mt-6 rounded-2xl border border-emerald-300 p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-semibold">Transmis par {r.appelant_email.split("@")[0]}</h2>
            <Parcours etape={r.etape} />
          </div>
          <div className="mt-4">
            <NoteRelais r={r} />
          </div>
          {admin && (r.etape === "a_conclure" || r.etape === "conclu") && (
            <p className="mt-4 text-sm">
              <Link href="/a-conclure" className="underline">
                Faire avancer depuis « À conclure »
              </Link>
            </p>
          )}
        </section>
      )}

      <section className="mt-6 rounded-2xl border border-neutral-200 p-6">
        <h2 className="text-lg font-semibold">Les appels déjà passés</h2>
        {appels && appels.length > 0 ? (
          <ol className="mt-4 flex flex-col gap-2 text-sm">
            {appels.map((a) => (
              <li key={a.id}>
                <span className="font-medium">{STATUTS_PROSPECT[a.resultat] ?? a.resultat}</span>
                <span className="text-neutral-500">
                  {" "}
                  · {dateCourte(a.cree_le)}
                  {a.auteur_email && ` · ${a.auteur_email.split("@")[0]}`}
                  {a.rappel_le && ` · rappel prévu le ${dateCourte(a.rappel_le)}`}
                </span>
                {a.note && <p className="whitespace-pre-line text-neutral-700">{a.note}</p>}
              </li>
            ))}
          </ol>
        ) : (
          <p className="mt-4 text-sm text-neutral-500">Aucun appel noté pour l&apos;instant.</p>
        )}
      </section>

      <section id="conversation" className="mt-6 scroll-mt-6 rounded-2xl border border-neutral-200 p-6">
        <h2 className="text-lg font-semibold">Conversation</h2>
        <div className="mt-4">
          {admin && !appelantDuProspect ? (
            <p className="text-sm text-neutral-500">Aucun appelant ne suit ce prospect : pas de conversation.</p>
          ) : (
            <Fil appelant={admin ? appelantDuProspect! : profil!.email} admin={admin} prospect={p.id} />
          )}
        </div>
      </section>

      {p.statut === "client" && admin && <ExportClient prospectId={p.id} />}

      <details className="mt-6 rounded-2xl border border-neutral-200 p-6">
        <summary className="cursor-pointer text-lg font-semibold">Toutes les infos sur l&apos;entreprise</summary>
      <div className="mt-6 grid gap-6 lg:grid-cols-[3fr_2fr]">
        <section className="rounded-2xl border border-neutral-200 p-6">
          <h2 className="text-lg font-semibold">Entreprise</h2>
          <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm">
            <Ligne terme="SIREN">
              {p.siren ? (
                <a
                  href={`https://annuaire-entreprises.data.gouv.fr/entreprise/${p.siren}`}
                  target="_blank"
                  rel="noreferrer"
                  className="underline underline-offset-2"
                >
                  {p.siren}
                </a>
              ) : undefined}
            </Ligne>
            <Ligne terme="SIRET">{p.siret}</Ligne>
            <Ligne terme="Adresse">
              {p.adresse && (
                <>
                  {p.adresse}
                  {reg.est_siege === false && <span className="text-neutral-500"> (établissement secondaire)</span>}
                  <a href={mapsUrl} target="_blank" rel="noreferrer" className="ml-2 text-neutral-500 underline">
                    Voir sur la carte
                  </a>
                </>
              )}
            </Ligne>
            <Ligne terme="Activité">
              {p.code_naf && `${libelleNaf(p.code_naf) ?? ""} (${p.code_naf})`}
            </Ligne>
            <Ligne terme="Forme juridique">{libelleForme(reg.nature_juridique)}</Ligne>
            <Ligne terme="Création">{dateJour(reg.date_creation)}</Ligne>
            <Ligne terme="Effectif">
              {reg.tranche_effectif_salarie !== undefined &&
                `${libelleTranche(reg.tranche_effectif_salarie)}${
                  reg.annee_tranche_effectif_salarie ? ` (en ${reg.annee_tranche_effectif_salarie})` : ""
                }`}
            </Ligne>
            <Ligne terme="Catégorie">{libelleCategorie(reg.categorie_entreprise)}</Ligne>
            <Ligne terme="Établissements">
              {reg.nombre_etablissements_ouverts ? `${reg.nombre_etablissements_ouverts} ouvert(s)` : undefined}
            </Ligne>
            <Ligne terme="Chiffre d'affaires">
              {reg.finances?.ca != null &&
                `${euros(reg.finances.ca)}${reg.finances.annee ? ` (${reg.finances.annee})` : ""}`}
            </Ligne>
            <Ligne terme="Résultat net">
              {reg.finances?.resultat_net != null &&
                `${euros(reg.finances.resultat_net)}${reg.finances.annee ? ` (${reg.finances.annee})` : ""}`}
            </Ligne>
            <Ligne terme="Label RGE">{reg.est_rge ? "Oui" : undefined}</Ligne>
          </dl>

          <h3 className="mt-6 font-semibold">Dirigeants</h3>
          {reg.dirigeants?.length ? (
            <ul className="mt-2 flex flex-col gap-1 text-sm">
              {reg.dirigeants.map((d, i) => (
                <li key={i}>
                  {d.denomination ?? `${nomPropre(d.prenoms)} ${nomPropre(d.nom)}`}
                  {d.qualite && <span className="text-neutral-500"> · {d.qualite}</span>}
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 text-sm text-neutral-500">
              {reg.est_entrepreneur_individuel
                ? "Entrepreneur individuel : le dirigeant est la personne elle-même (nom du registre ci-dessus)."
                : "Aucun dirigeant publié."}
            </p>
          )}

          <p className="mt-6 text-xs text-neutral-500">
            Source : {reg.source ?? "API Recherche d'entreprises"}
            {reg.date && `, mise à jour le ${dateJour(reg.date)}`}.
          </p>
        </section>

        <div className="flex flex-col gap-6">
          <BlocSite prospectId={p.id} domaine={p.domaine} site={donnees.site} tache={tacheSite} />

          <section className="rounded-2xl border border-neutral-200 p-6">
            <h2 className="text-lg font-semibold">Trouvée par</h2>
            {recherches.length ? (
              <ul className="mt-3 flex flex-col gap-2 text-sm">
                {recherches.map(({ r, nouveau }) => (
                  <li key={r.id}>
                    <Link href={`/recherches/${r.id}`} className="font-medium underline-offset-2 hover:underline">
                      {r.metier} à {r.ville}
                    </Link>
                    <span className="block text-xs text-neutral-500">
                      {r.rayon_km ? `${r.rayon_km} km autour · ` : ""}
                      {dateCourte(r.cree_le)}
                      {r.auteur_email && ` · ${r.auteur_email.split("@")[0]}`}
                      {nouveau && " · première découverte"}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-3 text-sm text-neutral-500">Aucune recherche.</p>
            )}
            <p className="mt-4 text-xs text-neutral-500">Fiche créée le {dateCourte(p.cree_le)}.</p>
          </section>
        </div>
      </div>
      </details>
    </>
  );
}

function origine(s: Saisie) {
  return `${s.source}${s.par ? ` par ${s.par.split("@")[0]}` : ""}, le ${dateCourte(s.date)}`;
}

function Ligne({ terme, children }: { terme: string; children: React.ReactNode }) {
  const vide = children === undefined || children === null || children === false || children === "";
  return (
    <>
      <dt className="text-neutral-500">{terme}</dt>
      <dd>{vide ? <span className="text-neutral-400">—</span> : children}</dd>
    </>
  );
}
