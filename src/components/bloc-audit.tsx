import { BoutonAnalyse } from "@/app/(app)/prospects/[id]/bouton-analyse";
import { Rafraichir } from "@/components/rafraichir";
import { type PointAudit, pointsAudit } from "@/lib/audit";
import type { AnalyseSite } from "@/lib/fiche";
import { dateCourte } from "@/lib/recherches";

export type TacheSite = { statut: string; erreur: string | null; progression: { etape?: string } | null } | null;

const EN_VUE = 5;

// L'audit du site, fait avant l'appel : l'appelant a sous les yeux ce qui ne va pas, en phrases à dire.
export function BlocAudit({
  prospectId,
  domaine,
  site,
  tache,
}: {
  prospectId: string;
  domaine: string | null;
  site?: AnalyseSite;
  tache: TacheSite;
}) {
  const enCours = tache?.statut === "en_attente" || tache?.statut === "en_cours";
  const points = pointsAudit(site);
  const pages = site?.audit?.pages_lues;

  return (
    <div>
      <Rafraichir actif={enCours} />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-semibold">Audit : ce qui ne va pas sur son site</h2>
        {domaine && !enCours && <BoutonAnalyse prospectId={prospectId} dejaFait={!!site} />}
      </div>

      {enCours && (
        <p className="mt-2 text-sm text-neutral-600">
          {tache?.statut === "en_attente"
            ? "Audit en attente. S'il ne démarre pas d'ici une minute, préviens un responsable."
            : `Audit en cours${tache?.progression?.etape ? ` : ${tache.progression.etape}` : "…"} Les points s'affichent ici tout seuls.`}
        </p>
      )}

      {!domaine ? (
        <p className="mt-2 text-sm text-neutral-600">
          Aucun site connu, donc rien à auditer. Si l&apos;entreprise en a un, ajoute-le sur sa fiche : l&apos;audit se lance tout seul.
        </p>
      ) : !site ? (
        !enCours && (
          <p className="mt-2 text-sm text-neutral-600">
            {tache?.statut === "echouee" ? `L'audit n'a pas marché : ${tache.erreur}` : "Lance l'audit avant d'appeler : c'est prêt en moins d'une minute."}
          </p>
        )
      ) : site.erreur ? (
        <p className="mt-2 text-sm text-neutral-600">
          Le site n&apos;a pas pu être lu ({site.erreur}). Ouvre-le toi-même, et ne parle pas d&apos;un problème que tu n&apos;as pas vu.
        </p>
      ) : points.length === 0 && !site.audit ? (
        <p className="mt-2 text-sm text-neutral-600">Seule la page d&apos;accueil a été lue : clique sur « Refaire l&apos;audit ».</p>
      ) : points.length === 0 ? (
        <p className="mt-2 text-sm text-neutral-600">
          L&apos;audit n&apos;a rien trouvé de gênant. N&apos;invente pas de problème : demande plutôt comment ses clients le trouvent.
        </p>
      ) : (
        <>
          <Points points={points.slice(0, EN_VUE)} />
          {points.length > EN_VUE && (
            <details className="mt-3 text-sm">
              <summary className="cursor-pointer text-neutral-600">Les autres points ({points.length - EN_VUE})</summary>
              <Points points={points.slice(EN_VUE)} />
            </details>
          )}
          <p className="mt-4 text-sm text-neutral-600">
            Choisis 2 ou 3 points, pas plus. Tu montres le problème ; la solution, c&apos;est un responsable qui l&apos;explique.
          </p>
        </>
      )}

      {site?.date && !site.erreur && (
        <p className="mt-2 text-xs text-neutral-500">
          Audit du {dateCourte(site.date)}
          {pages ? `, ${pages} page${pages > 1 ? "s" : ""} lue${pages > 1 ? "s" : ""}` : ""}
          {site.vitesse?.score_mobile != null && ", vitesse mesurée par Google"}
          {site.audit?.peu_lisible && ". Les textes de ce site n'ont pas pu être vérifiés"}.
        </p>
      )}
    </div>
  );
}

function Points({ points }: { points: PointAudit[] }) {
  return (
    <ul className="mt-3 flex flex-col gap-3 text-sm">
      {points.map((p) => (
        <li key={p.titre}>
          <p className="font-medium text-amber-800">{p.titre}</p>
          <p>« {p.aDire} »</p>
        </li>
      ))}
    </ul>
  );
}
