import Link from "next/link";
import { type Bonus, type Contrat, type Versement, bilan, dateFr, eur, lignesContrat } from "@/lib/commissions";
import { nomPropre } from "@/lib/recherches";

// Clients rapportés, commissions acquises et versées : vu par l'appelant et par les admins.
export function Gains({
  contrats,
  versements,
  bonus = [],
  actionsContrat,
}: {
  contrats: Contrat[];
  versements: Versement[];
  bonus?: Bonus[];
  actionsContrat?: (c: Contrat) => React.ReactNode;
}) {
  const b = bilan(contrats, versements, new Date(), bonus);
  return (
    <>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Case valeur={eur(b.acquis)} label={b.totalBonus > 0 ? `gagnés, dont ${eur(b.totalBonus)} de bonus` : "commissions gagnées"} />
        <Case valeur={eur(b.verse)} label="déjà versé" />
        <Case valeur={eur(b.reste)} label="reste à verser" accent="text-emerald-700" />
        <Case valeur={eur(b.enAttente)} label="en attente (14 jours)" accent="text-amber-700" />
      </div>
      <div className="mt-6 overflow-x-auto">
        {contrats.length === 0 ? (
          <p className="text-sm text-neutral-500">Aucun client signé pour l&apos;instant.</p>
        ) : (
          <table className="w-full text-left text-sm">
            <thead className="text-neutral-500">
              <tr>
                <th className="py-2 pr-4 font-medium">Client</th>
                <th className="py-2 pr-4 font-medium">Plan</th>
                <th className="py-2 pr-4 font-medium">Signé le</th>
                <th className="py-2 pr-4 text-right font-medium">Gagné</th>
                <th className="py-2 pr-4 font-medium">Prochaine commission</th>
                {actionsContrat && <th className="py-2 font-medium" />}
              </tr>
            </thead>
            <tbody>
              {contrats.map((c) => {
                const { acquises, prochaine, retracte } = lignesContrat(c);
                return (
                  <tr key={c.id} className="border-t border-neutral-200">
                    <td className="py-2 pr-4">
                      {c.prospect_id ? (
                        <Link href={`/prospects/${c.prospect_id}`} className="font-medium hover:underline">
                          {nomPropre(c.prospects?.nom) || "Client"}
                        </Link>
                      ) : (
                        <span className="font-medium">{c.prospects?.nom}</span>
                      )}
                    </td>
                    <td className="py-2 pr-4">
                      {c.plan_nom}
                      <span className="block text-xs text-neutral-500">
                        {eur(Number(c.commission_premier_mois))} puis {eur(Number(c.commission_mensuelle))}/mois
                      </span>
                    </td>
                    <td className="py-2 pr-4 whitespace-nowrap">
                      {dateFr(c.signe_le)}
                      {c.resilie_le && (
                        <span className="block text-xs text-red-700">
                          {retracte ? "Rétracté" : "Résilié"} le {dateFr(c.resilie_le)}
                        </span>
                      )}
                    </td>
                    <td className="py-2 pr-4 text-right">{eur(acquises.reduce((s, l) => s + l.montant, 0))}</td>
                    <td className="py-2 pr-4">
                      {prochaine ? `${eur(prochaine.montant)} le ${dateFr(prochaine.date)}` : "—"}
                    </td>
                    {actionsContrat && <td className="py-2">{actionsContrat(c)}</td>}
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
      {bonus.length > 0 && (
        <ul className="mt-4 flex flex-col gap-1 text-sm">
          {bonus.map((x) => (
            <li key={x.clients} className="text-emerald-700">
              Bonus {x.clients} clients : {eur(Number(x.montant))} (obtenu le {dateFr(x.obtenu_le)})
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

function Case({ valeur, label, accent }: { valeur: string; label: string; accent?: string }) {
  return (
    <div className="rounded-2xl border border-neutral-200 p-4">
      <p className={`text-2xl font-semibold ${accent ?? ""}`}>{valeur}</p>
      <p className="mt-1 text-sm text-neutral-600">{label}</p>
    </div>
  );
}
