import { Confirmation } from "@/components/avis";
import { type Plan, dateFr, eur } from "@/lib/commissions";

export type PlanSignature = Pick<Plan, "id" | "nom" | "prix_mensuel" | "commission_premier_mois" | "commission_mensuelle">;

// Les choix d'un plan : aucun n'est pris d'avance, car le plan fixe la commission.
export function OptionsPlans({ plans }: { plans: PlanSignature[] }) {
  return (
    <>
      <option value="" disabled>
        Choisir le plan…
      </option>
      {plans.map((p) => (
        <option key={p.id} value={p.id}>
          {p.nom} ({eur(Number(p.prix_mensuel))}/mois)
        </option>
      ))}
    </>
  );
}

// Avant de créer le contrat : le client, le plan et la commission, noir sur blanc.
export function ConfirmerSignature({
  client,
  appelant,
  stagiaire,
  plan,
  signeLe,
  surOui,
  surNon,
}: {
  client: string;
  appelant: string;
  stagiaire?: boolean;
  plan: PlanSignature;
  signeLe: string;
  surOui: () => void;
  surNon: () => void;
}) {
  const lignes = [
    ["Client", client],
    ["Plan", `${plan.nom}, ${eur(Number(plan.prix_mensuel))}/mois`],
    ["Signé le", signeLe ? dateFr(signeLe) : "Aujourd'hui"],
    ["Trouvé par", appelant],
    ["Commission", stagiaire ? "Aucune : c'est un stagiaire" : `${eur(Number(plan.commission_premier_mois))} le 1er mois, puis ${eur(Number(plan.commission_mensuelle))}/mois`],
  ];
  return (
    <Confirmation titre={`${client} a bien signé ?`} oui="Oui, enregistrer la signature" surOui={surOui} surNon={surNon}>
      <dl className="grid grid-cols-[auto_1fr] gap-x-5 gap-y-1.5">
        {lignes.map(([terme, valeur]) => (
          <div key={terme} className="contents">
            <dt>{terme}</dt>
            <dd className="font-medium text-neutral-900">{valeur}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-1">Le contrat est créé tout de suite, et {appelant} reçoit un message.</p>
    </Confirmation>
  );
}
