import Link from "next/link";
import { annulerDemande, enregistrerFacturation } from "@/app/(app)/gains/actions";
import { DemandeVersement } from "@/app/(app)/gains/formulaire";
import { Gains } from "@/components/gains";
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
  dateFr,
  eur,
} from "@/lib/commissions";

const CHAMP = "rounded-lg border border-neutral-300 bg-transparent px-3 py-2 text-sm";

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
  return (
    <>
      <section className="mt-8 rounded-2xl border border-emerald-300 p-6">
        <p className="text-sm text-neutral-600">Disponible maintenant</p>
        <p className="mt-1 text-4xl font-semibold text-emerald-700">{eur(k.disponible)}</p>
        {k.demande > 0 && <p className="mt-1 text-sm text-neutral-500">{eur(k.demande)} déjà demandés, virement en cours.</p>}
        <div className="mt-5">
          <ProgressionBonus valides={clientsValides(c)} paliers={paliers} />
        </div>
        <div className="mt-5">
          <fieldset disabled={lectureSeule}>
            <DemandeVersement disponible={k.disponible} />
          </fieldset>
        </div>
      </section>

      <section className="mt-8 rounded-2xl border border-neutral-200 p-5">
        <h2 className="font-semibold">Mes demandes et factures</h2>
        {d.length === 0 ? (
          <p className="mt-3 text-sm text-neutral-500">Aucune demande pour l&apos;instant.</p>
        ) : (
          <ul className="mt-3 divide-y divide-neutral-200 text-sm">
            {d.map((x) => (
              <li key={x.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <span>
                  <span className="font-medium">{eur(Number(x.montant))}</span>
                  <span className="text-neutral-500"> · demandé le {dateFr(x.cree_le)} · facture {x.numero}</span>
                </span>
                <span className="flex items-center gap-3">
                  <span className={x.statut === "payee" ? "text-green-700" : x.statut === "annulee" ? "text-neutral-500" : "text-amber-700"}>
                    {STATUTS_DEMANDE[x.statut]}
                  </span>
                  {!lectureSeule && (
                    <Link href={`/factures/${x.id}`} className="underline">
                      Facture
                    </Link>
                  )}
                  {x.statut === "en_attente" && !lectureSeule && (
                    <form action={annulerDemande}>
                      <input type="hidden" name="id" value={x.id} />
                      <button type="submit" className="text-neutral-500 hover:underline">
                        Annuler
                      </button>
                    </form>
                  )}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="mt-8 rounded-2xl border border-neutral-200 p-5">
        <h2 className="font-semibold">Mes commissions</h2>
        <div className="mt-4">
          <Gains contrats={c} versements={v} bonus={bonus} />
        </div>
      </section>

      <section className="mt-8 rounded-2xl border border-neutral-200 p-5">
        <h2 className="font-semibold">Mes coordonnées de facturation</h2>
        <p className="mt-1 text-sm text-neutral-500">
          Celles de ton auto-entreprise. Elles apparaissent sur tes factures. Pas encore de SIRET ? Lis le guide{" "}
          <Link href="/guides/devenir-auto-entrepreneur" className="underline">
            Devenir auto-entrepreneur
          </Link>
          .
        </p>
        <form action={enregistrerFacturation}>
          <fieldset disabled={lectureSeule} className="mt-4 grid gap-3 sm:grid-cols-2">
          <label className="flex flex-col gap-1 text-sm">
            Nom et prénom (ou nom de l&apos;entreprise)
            <input name="nom_legal" defaultValue={f?.nom_legal ?? ""} className={CHAMP} />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            SIRET (14 chiffres)
            <input name="siret" defaultValue={f?.siret ?? ""} inputMode="numeric" className={CHAMP} />
          </label>
          <label className="flex flex-col gap-1 text-sm sm:col-span-2">
            Adresse
            <input name="adresse" defaultValue={f?.adresse ?? ""} className={CHAMP} />
          </label>
          <label className="flex flex-col gap-1 text-sm sm:col-span-2">
            IBAN (pour recevoir les virements)
            <input name="iban" defaultValue={f?.iban ?? ""} className={CHAMP} />
          </label>
          <div>
            <button type="submit" className="rounded-lg border border-neutral-300 px-4 py-2 text-sm hover:bg-neutral-50">
              Enregistrer
            </button>
          </div>
          </fieldset>
        </form>
      </section>
    </>
  );
}
