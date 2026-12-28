import Link from "next/link";
import { FormulaireFacturation } from "@/app/(app)/gains/formulaire";
import { Retrait } from "@/app/(app)/gains/retrait";
import { Icone } from "@/components/icones";
import { ProgressionBonus } from "@/components/progression-bonus";
import {
  type Bonus,
  type Contrat,
  type Demande,
  type Palier,
  type Versement,
  STATUTS_DEMANDE,
  cagnotte,
  clientsValides,
  eurCourt,
  lignesContrat,
} from "@/lib/commissions";
import { nomPropre } from "@/lib/recherches";

export type Coordonnees = { nom_legal: string | null; siret: string | null; adresse: string | null; iban: string | null } | null;

// Le contenu de « Ma cagnotte ». En lecture seule pour l'aperçu des admins.
export function VueCagnotte({
  c,
  v,
  d,
  f,
  bonus = [],
  paliers = [],
  lectureSeule = false,
}: {
  c: Contrat[];
  v: Versement[];
  d: Demande[];
  f: Coordonnees;
  bonus?: Bonus[];
  paliers?: Pick<Palier, "clients" | "bonus">[];
  lectureSeule?: boolean;
}) {
  const k = cagnotte(c, v, d, bonus);
  const attente = d.find((x) => x.statut === "en_attente");
  // La prochaine commission, tous clients confondus.
  const suite = c
    .map((x) => lignesContrat(x).prochaine)
    .filter((x) => x !== null)
    .sort((x, y) => x.date.getTime() - y.date.getTime())[0];
  // Les virements reçus sans passer par une demande (notés à la main par un responsable) comptent aussi.
  const visibles = [
    ...d
      .filter((x) => x.statut !== "annulee")
      .map((x) => ({ id: x.id, facture: true, montant: Number(x.montant), statut: x.statut, le: (x.statut === "payee" && x.traitee_le) || x.cree_le })),
    ...v
      .filter((x) => !d.some((y) => x.note === `Facture ${y.numero}`))
      .map((x) => ({ id: x.id, facture: false, montant: Number(x.montant), statut: "payee" as const, le: x.verse_le })),
  ].sort((x, y) => y.le.localeCompare(x.le));
  return (
    <>
      <div className="flex flex-wrap gap-5">
        <Retrait
          disponible={k.disponible}
          prochaine={suite ? `${eurCourt(suite.montant)} de plus arrivent le ${jourMois(suite.date)}.` : null}
          compte={f?.iban ? f.iban.slice(-4) : null}
          manque={!f?.nom_legal || !f.siret || !f.adresse || !f.iban}
          attente={attente ? { id: attente.id, montant: k.demande } : null}
          lectureSeule={lectureSeule}
        />
        <ProgressionBonus valides={clientsValides(c)} paliers={paliers} />
      </div>

      <section className="carte">
        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
          <h2>{c.length === 0 ? "Tes clients" : c.length === 1 ? "Ton client" : `Tes ${c.length} clients`}</h2>
          <p className="text-base text-doux">
            {eurCourt(k.acquis)} gagnés en tout, {eurCourt(k.verse)} déjà versés
          </p>
        </div>
        <TableClients contrats={c} />
        {bonus.map((x) => (
          <p key={x.clients} className="flex justify-between gap-4 border-t-[1.5px] border-actif py-4 text-[17px]">
            <span>
              Bonus des {x.clients} clients, obtenu le {jourMois(x.obtenu_le)}
            </span>
            <span className="font-semibold tabular-nums">{eurCourt(Number(x.montant))}</span>
          </p>
        ))}
      </section>

      <section className="carte">
        <h2 className="mb-2">Tes virements</h2>
        {visibles.length === 0 ? (
          <p className="text-base text-doux">Aucun virement pour l&apos;instant.</p>
        ) : (
          <ul>
            {visibles.map((x) => (
              <li key={x.id} className="flex min-h-14 flex-wrap items-center justify-between gap-x-6 gap-y-2 py-2 text-[17px]">
                <span className="font-semibold">
                  {eurCourt(x.montant)} {x.statut === "payee" ? "reçus" : "demandés"} le {jourMois(x.le)}
                </span>
                <span className="flex items-center gap-4">
                  {!lectureSeule && x.facture && (
                    <Link href={`/factures/${x.id}`} className="bouton-lien">
                      Voir la facture
                    </Link>
                  )}
                  <span className={`pastille ${x.statut === "payee" ? "" : "pastille-ambre"}`}>{STATUTS_DEMANDE[x.statut]}</span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section id="facturation" className="carte scroll-mt-24">
        <h2>Où t&apos;envoyer l&apos;argent</h2>
        <p className="mt-2 text-base text-doux">
          Les informations de ton auto-entreprise : elles sont écrites sur tes factures. Pas encore de SIRET ? Lis le guide{" "}
          <Link href="/guides/devenir-auto-entrepreneur" className="underline">
            Devenir auto-entrepreneur
          </Link>
          .
        </p>
        <FormulaireFacturation f={f} lectureSeule={lectureSeule} />
      </section>

      <details className="carte group py-0!">
        <summary className="flex min-h-16 cursor-pointer list-none items-center justify-between gap-4 text-[17px] font-semibold">
          Comment sont calculées tes commissions
          <Icone nom="bas" className="text-vert transition-transform duration-200 group-open:rotate-180" />
        </summary>
        <p className="max-w-3xl pb-7 text-base leading-relaxed text-doux">
          La première commission arrive 14 jours après la signature. Ensuite, chaque client te rapporte une commission par mois
          tant qu&apos;il reste abonné : pendant 12 mois même si ton contrat s&apos;arrête, puis aussi longtemps que tu travailles
          avec nous. Tu retires ce que tu veux, quand tu veux : le site prépare ta facture et Legend Web fait le virement.
        </p>
      </details>
    </>
  );
}

const jourMois = (d: Date | string) =>
  new Date(d).toLocaleDateString("fr-FR", { day: "numeric", month: "long", timeZone: typeof d === "string" && d.length > 10 ? "Europe/Paris" : "UTC" });

// Un tableau sur ordinateur, une liste sur téléphone.
function TableClients({ contrats }: { contrats: Contrat[] }) {
  if (contrats.length === 0) {
    return <p className="text-base text-doux">Aucun client signé pour l&apos;instant.</p>;
  }
  const lignes = contrats.map((x) => {
    const { acquises, prochaine, retracte } = lignesContrat(x);
    return {
      id: x.id,
      nom: nomPropre(x.prospects?.nom) || "Client",
      lien: x.prospect_id ? `/prospects/${x.prospect_id}` : null,
      plan: x.plan_nom,
      gagne: eurCourt(acquises.reduce((s, l) => s + l.montant, 0)),
      date: prochaine ? jourMois(prochaine.date) : null,
      montant: prochaine ? eurCourt(prochaine.montant) : "",
      fin: x.resilie_le ? `${retracte ? "Rétracté" : "Résilié"} le ${jourMois(x.resilie_le)}` : null,
    };
  });
  const nom = (l: (typeof lignes)[number]) =>
    l.lien ? (
      <Link href={l.lien} className="hover:underline">
        {l.nom}
      </Link>
    ) : (
      l.nom
    );
  return (
    <>
      <table className="hidden w-full text-left text-[17px] tabular-nums md:table">
        <thead>
          <tr className="text-[15px] text-doux [&>th]:py-3 [&>th]:font-medium">
            <th className="w-[34%]">Client</th>
            <th>Plan</th>
            <th>Prochaine commission</th>
            <th className="text-right">Montant</th>
            <th className="text-right">Déjà gagné</th>
          </tr>
        </thead>
        <tbody>
          {lignes.map((l) => (
            <tr key={l.id} className="border-t-[1.5px] border-actif [&>*]:py-[18px]">
              <th scope="row" className="font-semibold">
                {nom(l)}
              </th>
              <td>{l.plan}</td>
              <td className={l.date ? "" : "text-doux"}>{l.fin ?? l.date ?? "Terminé"}</td>
              <td className="text-right">{l.montant}</td>
              <td className="text-right font-semibold">{l.gagne}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <ul className="md:hidden">
        {lignes.map((l) => (
          <li key={l.id} className="flex flex-col gap-1 border-t-[1.5px] border-actif py-4 tabular-nums">
            <span className="flex justify-between gap-3 text-lg font-semibold">
              <span>{nom(l)}</span>
              <span>{l.gagne}</span>
            </span>
            <span className="flex justify-between gap-3 text-[15px] text-doux">
              <span>Plan {l.plan}</span>
              <span>{l.fin ?? (l.date ? `${l.montant} le ${l.date}` : "Terminé")}</span>
            </span>
          </li>
        ))}
      </ul>
    </>
  );
}
