import { BoutonCopier } from "@/components/bouton-copier";
import { type AnalyseSite, type Registre, dateJour, libelleForme, urlSite } from "@/lib/fiche";
import { libelleTranche, nomPropre } from "@/lib/recherches";

// Pour le client qui veut son rapport par écrit : il le demande lui-même ici.
const LIEN_AUDIT = "https://legendweb.fr/audit-seo-gratuit";

// L'essentiel à savoir avant de composer le numéro : le nom à demander, l'entreprise, son site.
// Le même bloc sert à la fiche et au mode appel.
export function QuiJAppelle({
  domaine,
  registre: reg = {},
  site,
  numero,
}: {
  domaine: string | null;
  registre?: Registre;
  site?: AnalyseSite;
  numero?: string | null;
}) {
  const dirigeants = (reg.dirigeants ?? [])
    .map((d) => d.denomination ?? [nomPropre(d.prenoms), nomPropre(d.nom)].filter(Boolean).join(" "))
    .filter(Boolean)
    .slice(0, 3);
  const entreprise = [
    libelleForme(reg.nature_juridique),
    reg.date_creation && `créée le ${dateJour(reg.date_creation)}`,
    reg.tranche_effectif_salarie !== undefined && libelleTranche(reg.tranche_effectif_salarie),
  ].filter(Boolean);
  const problemes =
    site && !site.erreur
      ? [
          site.mobile === false && "pas adapté au téléphone",
          site.https === false && "pas sécurisé",
          site.vitesse?.score_mobile != null && site.vitesse.score_mobile < 50 && "lent sur téléphone",
        ].filter(Boolean)
      : [];

  return (
    <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm">
      <dt className="text-neutral-500">À demander</dt>
      <dd className="font-medium">
        {dirigeants.length ? (
          dirigeants.join(", ")
        ) : (
          <span className="font-normal text-neutral-600">Le ou la responsable (nom non publié)</span>
        )}
      </dd>
      <dt className="text-neutral-500">Entreprise</dt>
      <dd>{entreprise.length ? entreprise.join(" · ") : <span className="text-neutral-400">—</span>}</dd>
      <dt className="text-neutral-500">Site</dt>
      <dd>
        {domaine ? (
          <>
            <a href={urlSite(domaine)} target="_blank" rel="noreferrer" className="underline">
              {domaine}
            </a>
            {problemes.length > 0 && <span className="text-amber-800"> · {problemes.join(", ")}</span>}
            {site?.agence && <span className="text-neutral-500"> · fait par {site.agence.nom}</span>}
          </>
        ) : (
          <span className="font-medium text-amber-800">Pas de site trouvé</span>
        )}
      </dd>
      {domaine && (
        <>
          <dt className="text-neutral-500">S&apos;il veut un rapport écrit</dt>
          <dd className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <a href={LIEN_AUDIT} target="_blank" rel="noreferrer" className="underline">
              {LIEN_AUDIT.replace("https://", "")}
            </a>
            <BoutonCopier texte={LIEN_AUDIT} />
          </dd>
        </>
      )}
      {numero && (
        <>
          <dt className="text-neutral-500">Numéro trouvé</dt>
          <dd className="text-neutral-600">{numero}</dd>
        </>
      )}
    </dl>
  );
}
