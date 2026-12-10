import Link from "next/link";
import { Suspense } from "react";
import { headers } from "next/headers";
import { connection } from "next/server";
import { MenuPoints, STYLE_ACTION } from "@/components/menu-points";
import { type Candidature, DISPONIBILITES, SITUATIONS, STATUTS_CANDIDATURE } from "@/lib/candidatures";
import { dateCourte } from "@/lib/recherches";
import { createClient } from "@/lib/supabase/server";
import { ajouterALEquipe, changerStatut, supprimerCandidature } from "./actions";
import { BoutonConfirme } from "./bouton-confirme";

export default function CandidaturesPage({ searchParams }: PageProps<"/equipe/candidatures">) {
  return (
    <div className="flex flex-1 flex-col">
      <main className="mx-auto w-full max-w-5xl flex-1 p-6 md:p-10">
        <Link href="/equipe" className="text-sm text-neutral-500 hover:text-neutral-900">
          ← Équipe
        </Link>
        <h1 className="mt-2 text-2xl font-semibold">Candidatures</h1>
        <p className="mt-1 text-neutral-600">
          Les personnes qui veulent devenir appelant. Quand tu en retiens une, « Ajouter à l&apos;équipe » crée son
          accès appelant.
        </p>
        <Suspense fallback={<p className="mt-8 text-neutral-500">Chargement…</p>}>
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

  const cible = toutes.find((c) => c.id === (params.ajoute ?? params.deja ?? params.echec));
  const bandeau = cible
    ? params.ajoute
      ? `${cible.prenom} ${cible.nom} fait maintenant partie de l'équipe, comme appelant. Dis-lui d'aller sur le site, de cliquer « Se connecter » puis « Première connexion » pour choisir son mot de passe.`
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
        <p className={`mt-4 rounded-lg px-4 py-3 text-sm ${params.echec ? "bg-red-50 text-red-800" : "bg-emerald-50 text-emerald-800"}`}>{bandeau}</p>
      )}
      {toutes.length === 0 && <p className="mt-8 text-neutral-500">Aucune candidature pour l&apos;instant.</p>}
      {groupes.map((g) => {
        const liste = toutes.filter((c) => c.statut === g.statut);
        if (!liste.length) return null;
        const cartes = (
          <ul className="mt-3 flex flex-col gap-3">
            {liste.map((c) => (
              <Carte key={c.id} c={c} />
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
          <details key={g.statut} className="mt-8">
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

function Carte({ c }: { c: Candidature }) {
  const autres = Object.keys(STATUTS_CANDIDATURE).filter((s) => s !== c.statut);
  const verbe: Record<string, string> = {
    nouvelle: "Remettre en nouvelle",
    contactee: "Marquer contactée",
    retenue: "Marquer retenue",
    refusee: "Refuser",
  };
  return (
    <li className="rounded-2xl border border-neutral-200 p-5">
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
              <form action={ajouterALEquipe}>
                <input type="hidden" name="id" value={c.id} />
                <BoutonConfirme question={`Ajouter ${c.prenom} ${c.nom} à l'équipe comme appelant ? Il ou elle pourra se connecter à l'outil.`}>
                  Ajouter à l&apos;équipe (appelant)
                </BoutonConfirme>
              </form>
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
      {c.experience && <Texte titre="Expérience">{c.experience}</Texte>}
      <Texte titre="Pourquoi ça l'intéresse">{c.motivation}</Texte>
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
