import { Rafraichir } from "@/components/rafraichir";
import { type AnalyseSite, dateJour, telephoneLisible } from "@/lib/fiche";
import { dateCourte } from "@/lib/recherches";
import { BoutonAnalyse } from "./bouton-analyse";

const RESEAUX: Record<string, string> = {
  facebook: "Facebook",
  instagram: "Instagram",
  linkedin: "LinkedIn",
  pagesjaunes: "PagesJaunes",
  youtube: "YouTube",
  tiktok: "TikTok",
  x: "X (Twitter)",
};

// Bloc « Site » de la fiche : ce que l'analyse automatique a lu sur le site de l'entreprise.
export function BlocSite({
  prospectId,
  domaine,
  site,
  tache,
}: {
  prospectId: string;
  domaine: string | null;
  site: AnalyseSite | undefined;
  tache: { statut: string; erreur: string | null; progression: { etape?: string } | null } | null;
}) {
  const enCours = tache?.statut === "en_attente" || tache?.statut === "en_cours";

  return (
    <section className="rounded-2xl border border-neutral-200 p-6">
      <Rafraichir actif={enCours} />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-semibold">Site</h2>
        {domaine && !enCours && <BoutonAnalyse prospectId={prospectId} dejaFait={!!site} />}
      </div>

      {!domaine ? (
        <p className="mt-2 text-sm text-neutral-500">
          Pas de site connu. Il sera analysé tout seul dès qu&apos;il sera renseigné.
        </p>
      ) : enCours ? (
        <p className="mt-2 text-sm text-neutral-600">
          Analyse en cours{tache?.progression?.etape ? ` : ${tache.progression.etape}` : "…"}
          {tache?.statut === "en_attente" && " Elle se fera toute seule."}
        </p>
      ) : !site ? (
        <p className="mt-2 text-sm text-neutral-500">
          {tache?.statut === "echouee" ? `Analyse impossible : ${tache.erreur}` : "Pas encore analysé."}
        </p>
      ) : site.erreur && !site.titre ? (
        <p className="mt-2 rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-900">{site.erreur}</p>
      ) : (
        <dl className="mt-4 grid grid-cols-[auto_minmax(0,1fr)] gap-x-6 gap-y-2 text-sm wrap-anywhere max-sm:gap-x-4">
          <Ligne terme="Adresse">
            {site.url && (
              <a href={site.url} target="_blank" rel="noreferrer" className="break-all underline underline-offset-2">
                {site.url}
              </a>
            )}
          </Ligne>
          <Ligne terme="Outil (CMS)">{site.cms ?? "Non reconnu (fait sur mesure ou outil rare)"}</Ligne>
          <Ligne terme="Sécurisé (HTTPS)">
            <OuiNon valeur={site.https} />
            {site.https && site.redirige_vers_https === false && (
              <span className="text-amber-700"> · l&apos;adresse en http ne redirige pas</span>
            )}
          </Ligne>
          <Ligne terme="Adapté au mobile">
            <OuiNon valeur={site.mobile} />
          </Ligne>
          <Ligne terme="Vitesse sur mobile">
            {site.vitesse?.score_mobile != null ? (
              <>
                <span className={couleurScore(site.vitesse.score_mobile)}>{site.vitesse.score_mobile} / 100</span>
                {site.vitesse.lcp && <span className="text-neutral-500"> · affichage en {site.vitesse.lcp}</span>}
              </>
            ) : (
              <span className="text-neutral-500">{site.vitesse?.erreur ?? "Non mesurée"}</span>
            )}
          </Ligne>
          <Ligne terme="Titre">{site.titre}</Ligne>
          <Ligne terme="Description">{site.description ?? <span className="text-amber-700">Aucune</span>}</Ligne>
          <Ligne terme="Données structurées">
            {site.donnees_structurees?.length ? (
              site.donnees_structurees.join(", ")
            ) : (
              <span className="text-amber-700">Aucune (Google et les IA comprennent moins bien le site)</span>
            )}
          </Ligne>
          <Ligne terme="Robots des IA">
            {site.robots_ia_bloques?.length ? (
              <span className="text-amber-700">Bloqués : {site.robots_ia_bloques.join(", ")}</span>
            ) : (
              "Autorisés"
            )}
          </Ligne>
          <Ligne terme="Dernière mise à jour">
            {site.dernier_contenu
              ? dateJour(site.dernier_contenu)
              : site.annee_copyright
                ? `Inconnue (mention © ${site.annee_copyright})`
                : undefined}
          </Ligne>
          <Ligne terme="Emails">
            {site.emails?.length ? (
              site.emails.map((e) => (
                <a key={e} href={`mailto:${e}`} className="mr-3 underline underline-offset-2">
                  {e}
                </a>
              ))
            ) : undefined}
          </Ligne>
          <Ligne terme="Téléphones">
            {site.telephones?.length ? site.telephones.map(telephoneLisible).join(" · ") : undefined}
          </Ligne>
          <Ligne terme="Fait par">
            {site.agence &&
              (site.agence.lien ? (
                <a href={site.agence.lien} target="_blank" rel="noreferrer" className="underline underline-offset-2">
                  {site.agence.nom}
                </a>
              ) : (
                site.agence.nom
              ))}
          </Ligne>
          <Ligne terme="Réseaux">
            {site.reseaux && Object.keys(site.reseaux).length ? (
              Object.entries(site.reseaux).map(([nom, lien]) => (
                <a key={nom} href={lien} target="_blank" rel="noreferrer" className="mr-3 underline underline-offset-2">
                  {RESEAUX[nom] ?? nom}
                </a>
              ))
            ) : undefined}
          </Ligne>
        </dl>
      )}

      {site?.date && (
        <p className="mt-4 text-xs text-neutral-500">
          Source : lecture du site le {dateCourte(site.date)}
          {site.pages_lues?.length ? ` (${site.pages_lues.length} page${site.pages_lues.length > 1 ? "s" : ""})` : ""}
          {site.vitesse?.score_mobile != null && ", vitesse mesurée par Google PageSpeed Insights"}.
        </p>
      )}
    </section>
  );
}

function couleurScore(score: number) {
  return score >= 90 ? "font-medium text-green-700" : score >= 50 ? "font-medium text-amber-700" : "font-medium text-red-700";
}

function OuiNon({ valeur }: { valeur: boolean | null | undefined }) {
  if (valeur === undefined || valeur === null) return <span className="text-neutral-400">—</span>;
  return valeur ? <span>Oui</span> : <span className="font-medium text-red-700">Non</span>;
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
