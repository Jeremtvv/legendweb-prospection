import Link from "next/link";
import { Suspense } from "react";
import { Icone } from "@/components/icones";
import { Squelette } from "@/components/squelette";
import { headers } from "next/headers";
import { connection } from "next/server";
import { MenuPoints, STYLE_ACTION } from "@/components/menu-points";
import {
  type Candidature,
  DELAIS_REFUS,
  DISPONIBILITES,
  MOTIFS_REFUS,
  SITUATIONS,
  STATUTS_CANDIDATURE,
  dateLongue,
  emailRefus,
} from "@/lib/candidatures";
import { emailBranche } from "@/lib/email";
import { dateCourte } from "@/lib/recherches";
import { createClient } from "@/lib/supabase/server";
import {
  ajouterALEquipe,
  changerStatut,
  marquerEmailEnvoye,
  refuserCandidature,
  renvoyerEmailRefus,
  supprimerCandidature,
} from "./actions";
import { BoutonConfirme } from "./bouton-confirme";

export default function CandidaturesPage({ searchParams }: PageProps<"/equipe/candidatures">) {
  return (
    <div className="flex flex-1 flex-col">
      <main className="page-texte">
        <Link href="/equipe" className="bouton-lien">
          <Icone nom="gauche" taille={20} />
          Équipe
        </Link>
        <h1 className="mt-2 text-2xl font-semibold">Candidatures</h1>
        <p className="mt-1 text-neutral-600">
          Les personnes qui veulent devenir appelant. Quand tu en retiens une, « Ajouter à l&apos;équipe » crée son
          accès appelant.
        </p>
        <Suspense fallback={<Squelette className="mt-8" />}>
          <Contenu searchParams={searchParams} />
        </Suspense>
      </main>
    </div>
  );
}

const PILULE: Record<string, string> = {
  nouvelle: "bg-emerald-500/15 text-emerald-600",
  contactee: "bg-amber-500/15 text-amber-600",
  retenue: "bg-neutral-100 text-neutral-700",
  refusee: "bg-neutral-100 text-neutral-500",
};

async function Contenu({ searchParams }: { searchParams: PageProps<"/equipe/candidatures">["searchParams"] }) {
  await connection();
  const [params, h, supabase] = await Promise.all([searchParams, headers(), createClient()]);
  const { data, error } = await supabase.from("candidatures").select("*").order("cree_le", { ascending: false }).limit(500);
  if (error) {
    return <p className="mt-8 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-800">Lecture impossible : {error.message}</p>;
  }
  const toutes = (data ?? []) as Candidature[];
  const origine = `${h.get("x-forwarded-proto") ?? "https"}://${h.get("x-forwarded-host") ?? h.get("host")}`;

  const branche = emailBranche();
  const cible = toutes.find((c) => c.id === (params.ajoute ?? params.deja ?? params.echec ?? params.garde ?? params.refusee));
  const bandeau = cible
    ? params.garde
      ? `La candidature de ${cible.prenom} ${cible.nom} n'a pas pu être supprimée. Réessaie dans un instant.`
      : params.refusee
      ? params.email === "ok"
        ? `Candidature de ${cible.prenom} ${cible.nom} refusée. L'email lui a été envoyé.`
        : branche
          ? `Candidature de ${cible.prenom} ${cible.nom} refusée, mais l'email n'a pas pu partir. Réessaie avec « Renvoyer l'email » sur sa fiche.`
          : `Candidature de ${cible.prenom} ${cible.nom} refusée. L'envoi automatique d'emails n'est pas encore branché : clique « Envoyer depuis ma messagerie » sur sa fiche, le message est déjà écrit.`
      : params.ajoute
      ? `${cible.prenom} ${cible.nom} fait maintenant partie de l'équipe, comme appelant. Dis-lui d'aller sur le site, de cliquer « Se connecter » puis « Première fois, ou mot de passe oublié » pour choisir son mot de passe.`
      : params.deja
        ? `${cible.prenom} ${cible.nom} faisait déjà partie de l'équipe. Sa candidature est marquée retenue.`
        : `L'ajout de ${cible.prenom} ${cible.nom} n'a pas marché. Réessaie, ou ajoute-le depuis la page Équipe.`
    : null;

  const groupes = [
    { statut: "nouvelle", titre: "Nouvelles", ouvert: true },
    { statut: "contactee", titre: "Contactées", ouvert: true },
    { statut: "retenue", titre: "Retenues", ouvert: false },
    { statut: "refusee", titre: "Refusées", ouvert: false },
  ];

  return (
    <>
      <p className="mt-4 rounded-xl border border-neutral-200 px-4 py-3 text-sm text-neutral-600">
        Le lien à partager (sites d&apos;emploi, bouche-à-oreille) :{" "}
        <span className="font-medium text-neutral-900 select-all">{origine}/postuler</span>
        <span className="block text-neutral-500">L&apos;accueil {origine} explique aussi le rôle d&apos;appelant.</span>
      </p>
      {bandeau && (
        <p
          className={`mt-4 rounded-lg px-4 py-3 text-sm ${
            params.echec || params.garde || (params.refusee && params.email !== "ok") ? "bg-amber-50 text-amber-800" : "bg-emerald-50 text-emerald-800"
          }`}
        >
          {bandeau}
        </p>
      )}
      {toutes.length === 0 && <p className="mt-8 text-neutral-500">Aucune candidature pour l&apos;instant.</p>}
      {groupes.map((g) => {
        const liste = toutes.filter((c) => c.statut === g.statut);
        if (!liste.length) return null;
        const cartes = (
          <ul className="mt-3 flex flex-col gap-3">
            {liste.map((c) => (
              <Carte
                key={c.id}
                c={c}
                refuser={params.refuser === c.id}
                ajouter={params.ajouter === c.id}
                manque={params.manque === "1"}
                origine={origine}
                branche={branche}
              />
            ))}
          </ul>
        );
        return g.ouvert ? (
          <section key={g.statut} className="mt-8">
            <h2 className="font-semibold">
              {g.titre} <span className="font-normal text-neutral-500">({liste.length})</span>
            </h2>
            {cartes}
          </section>
        ) : (
          <details key={g.statut} className="mt-8" open={liste.some((c) => c.id === params.refusee || c.id === params.ajoute)}>
            <summary className="cursor-pointer font-semibold">
              {g.titre} <span className="font-normal text-neutral-500">({liste.length})</span>
            </summary>
            {cartes}
          </details>
        );
      })}
    </>
  );
}

type PropsCarte = { c: Candidature; refuser: boolean; ajouter: boolean; manque: boolean; origine: string; branche: boolean };

function Carte({ c, refuser, ajouter, manque, origine, branche }: PropsCarte) {
  // « Refuser » passe par un petit formulaire (motif et délai), pas par un simple clic.
  const autres = Object.keys(STATUTS_CANDIDATURE).filter((s) => s !== c.statut && s !== "refusee");
  const verbe: Record<string, string> = {
    nouvelle: "Remettre en nouvelle",
    contactee: "Marquer contactée",
    retenue: "Marquer retenue",
    refusee: "Refuser",
  };
  return (
    <li id={`c-${c.id}`} className="scroll-mt-28 rounded-2xl border border-neutral-200 p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-lg font-semibold">
            {c.prenom} {c.nom}
          </p>
          <p className="text-sm text-neutral-500">
            {c.ville} · postulé le {dateCourte(c.cree_le)}
            {c.traite_par && c.traite_le && ` · ${STATUTS_CANDIDATURE[c.statut].toLowerCase()} par ${c.traite_par} le ${dateCourte(c.traite_le)}`}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${PILULE[c.statut] ?? ""}`}>{STATUTS_CANDIDATURE[c.statut]}</span>
          <MenuPoints>
            {c.statut !== "retenue" && (
              <Link href={`/equipe/candidatures?ajouter=${c.id}#c-${c.id}`} className={STYLE_ACTION}>
                Ajouter à l&apos;équipe (appelant)…
              </Link>
            )}
            {c.statut !== "refusee" && (
              <Link href={`/equipe/candidatures?refuser=${c.id}#c-${c.id}`} className={STYLE_ACTION}>
                Refuser…
              </Link>
            )}
            {autres.map((s) => (
              <form key={s} action={changerStatut}>
                <input type="hidden" name="id" value={c.id} />
                <input type="hidden" name="statut" value={s} />
                <button type="submit" className={STYLE_ACTION}>
                  {verbe[s]}
                </button>
              </form>
            ))}
            <form action={supprimerCandidature}>
              <input type="hidden" name="id" value={c.id} />
              <BoutonConfirme danger question={`Supprimer définitivement la candidature de ${c.prenom} ${c.nom} ?`}>
                Supprimer
              </BoutonConfirme>
            </form>
          </MenuPoints>
        </div>
      </div>
      <dl className="mt-4 grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
        <Info terme="Email">
          <a href={`mailto:${c.email}`} className="underline hover:text-neutral-900">
            {c.email}
          </a>
        </Info>
        <Info terme="Téléphone">
          <a href={`tel:${c.telephone.replace(/\s/g, "")}`} className="underline hover:text-neutral-900">
            {c.telephone}
          </a>
        </Info>
        <Info terme="Situation">{SITUATIONS[c.situation] ?? c.situation}</Info>
        <Info terme="Temps disponible">{DISPONIBILITES[c.disponibilite] ?? c.disponibilite}</Info>
        {c.source && <Info terme="Nous a connus par">{c.source}</Info>}
      </dl>
      <div className="mt-4 text-sm">
        {c.cv_chemin ? (
          <a
            href={`/equipe/candidatures/cv/${c.id}`}
            target="_blank"
            rel="noopener"
            className="inline-block rounded-lg border border-neutral-300 px-3 py-2 font-medium hover:bg-neutral-50"
          >
            Voir le CV
          </a>
        ) : (
          <p className="text-neutral-500">Pas de CV : candidature envoyée avant qu&apos;il soit demandé.</p>
        )}
      </div>
      {c.experience && <Texte titre="Expérience">{c.experience}</Texte>}
      <Texte titre="Pourquoi ça l'intéresse">{c.motivation}</Texte>
      {c.statut === "refusee" && <InfosRefus c={c} origine={origine} branche={branche} />}
      {ajouter && c.statut !== "retenue" && <FormulaireAjout c={c} />}
      {refuser && c.statut !== "refusee" && <FormulaireRefus c={c} manque={manque} branche={branche} />}
    </li>
  );
}

function Info({ terme, children }: { terme: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-neutral-500">{terme}</dt>
      <dd className="text-neutral-800">{children}</dd>
    </div>
  );
}

function Texte({ titre, children }: { titre: string; children: string }) {
  return (
    <div className="mt-4 text-sm">
      <p className="text-neutral-500">{titre}</p>
      <p className="mt-1 whitespace-pre-line text-neutral-800">{children}</p>
    </div>
  );
}

const CHAMP = "rounded-lg border border-neutral-300 bg-transparent px-3 py-2 text-sm font-normal";

function FormulaireAjout({ c }: { c: Candidature }) {
  return (
    <form action={ajouterALEquipe} className="mt-5 flex flex-col gap-3 rounded-xl border border-emerald-300 p-4">
      <input type="hidden" name="id" value={c.id} />
      <p className="font-medium">Ajouter {c.prenom} à l&apos;équipe comme appelant</p>
      <label className="flex flex-col gap-1 text-sm font-medium">
        Sa zone
        <input name="zone" defaultValue={c.ville} placeholder="Bordeaux, Mérignac ou Gironde" className={CHAMP} />
        <span className="font-normal text-neutral-500">
          Des villes ou des départements, séparés par des virgules. Ses recherches se limitent à cette zone. Vide :
          toute la France.
        </span>
      </label>
      <div className="flex flex-wrap gap-2">
        <button type="submit" className="rounded-lg bg-emerald-700 px-3 py-2 text-sm font-medium text-white hover:bg-emerald-800">
          Ajouter à l&apos;équipe
        </button>
        <Link href="/equipe/candidatures" className="rounded-lg border border-neutral-300 px-3 py-2 text-sm hover:bg-neutral-50">
          Annuler
        </Link>
      </div>
    </form>
  );
}

function FormulaireRefus({ c, manque, branche }: { c: Candidature; manque: boolean; branche: boolean }) {
  return (
    <form action={refuserCandidature} className="mt-5 flex flex-col gap-3 rounded-xl border border-red-500/30 bg-red-500/5 p-4">
      <input type="hidden" name="id" value={c.id} />
      <p className="font-medium">Refuser la candidature de {c.prenom}</p>
      {manque && <p className="text-sm text-red-700">Choisis un motif, et écris-le si tu choisis « Autre ».</p>}
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="flex flex-col gap-1 text-sm font-medium">
          Pourquoi
          <select name="motif" required defaultValue="" className={CHAMP}>
            <option value="" disabled>
              Choisir…
            </option>
            {Object.entries(MOTIFS_REFUS).map(([cle, texte]) => (
              <option key={cle} value={cle}>
                {texte}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium">
          Peut repostuler
          <select name="delai" defaultValue="3" className={CHAMP}>
            {Object.entries(DELAIS_REFUS).map(([cle, texte]) => (
              <option key={cle} value={cle}>
                {texte}
              </option>
            ))}
          </select>
        </label>
      </div>
      <label className="flex flex-col gap-1 text-sm font-medium">
        <span>
          Précision <span className="font-normal text-neutral-500">(facultatif, ajoutée au motif dans l&apos;email)</span>
        </span>
        <textarea name="precision" rows={2} maxLength={600} className={CHAMP} />
      </label>
      <p className="text-xs text-neutral-500">
        {branche
          ? `Un email part à ${c.email} avec ce motif et la date à partir de laquelle il ou elle peut repostuler.`
          : "L'envoi automatique d'emails n'est pas encore branché : après le refus, tu pourras envoyer l'email (déjà écrit) depuis ta messagerie."}
      </p>
      <div className="flex flex-wrap gap-2">
        <button type="submit" className="rounded-lg bg-red-700 px-3 py-2 text-sm font-medium text-white hover:bg-red-800">
          {branche ? "Refuser et envoyer l'email" : "Refuser"}
        </button>
        <Link href="/equipe/candidatures" className="rounded-lg border border-neutral-300 px-3 py-2 text-sm hover:bg-neutral-50">
          Annuler
        </Link>
      </div>
    </form>
  );
}

function InfosRefus({ c, origine, branche }: { c: Candidature; origine: string; branche: boolean }) {
  const { sujet, texte } = emailRefus(c, origine);
  const mailto = `mailto:${c.email}?subject=${encodeURIComponent(sujet)}&body=${encodeURIComponent(texte)}`;
  return (
    <div className="mt-5 rounded-xl border border-neutral-200 p-4 text-sm">
      <p className="text-neutral-500">Motif du refus</p>
      <p className="mt-1 text-neutral-800">{c.motif_refus ?? "Pas de motif noté."}</p>
      <p className="mt-3 text-neutral-600">
        {c.retenter_apres ? `Peut repostuler à partir du ${dateLongue(c.retenter_apres)}.` : "Peut repostuler dès maintenant."}{" "}
        {c.email_refus_le ? `Email envoyé le ${dateCourte(c.email_refus_le)}.` : "Email pas encore envoyé."}
      </p>
      {!c.email_refus_le && (
        <div className="mt-3 flex flex-wrap gap-2">
          {branche && (
            <form action={renvoyerEmailRefus}>
              <input type="hidden" name="id" value={c.id} />
              <button type="submit" className="rounded-lg border border-neutral-300 px-3 py-1.5 hover:bg-neutral-50">
                Renvoyer l&apos;email
              </button>
            </form>
          )}
          <a href={mailto} className="rounded-lg border border-neutral-300 px-3 py-1.5 hover:bg-neutral-50">
            Envoyer depuis ma messagerie
          </a>
          <form action={marquerEmailEnvoye}>
            <input type="hidden" name="id" value={c.id} />
            <button type="submit" className="rounded-lg px-3 py-1.5 text-neutral-600 underline hover:text-neutral-900">
              C&apos;est fait, je l&apos;ai envoyé
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
