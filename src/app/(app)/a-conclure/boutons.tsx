"use client";

import { useState } from "react";
import { BoutonConfirme, useEnvoi } from "@/components/avis";
import { ConfirmerSignature, OptionsPlans, type PlanSignature } from "@/components/confirmer-signature";
import type { Relais } from "@/lib/relais";
import { avancerRelais, signerRelais } from "./actions";

const CHAMP = "rounded-lg border border-neutral-300 bg-transparent px-2 py-2 text-sm";

// Faire avancer un prospect transmis : chaque étape demande confirmation.
export function BoutonsRelais({
  id,
  etape,
  client,
  appelant,
  plans,
}: {
  id: string;
  etape: Relais["etape"];
  client: string;
  appelant: string;
  plans: PlanSignature[];
}) {
  const [planId, setPlanId] = useState("");
  const [signeLe, setSigneLe] = useState("");
  const [demande, setDemande] = useState(false);
  const { enCours, envoyer } = useEnvoi();
  const plan = plans.find((p) => p.id === planId);
  return (
    <div className="mt-5 flex flex-wrap items-end gap-3 border-t border-neutral-200 pt-4">
      {etape === "a_conclure" && (
        <BoutonConfirme
          action={() => avancerRelais(id, "conclu")}
          libelle="Conclu"
          titre={`Noter ${client} comme conclu ?`}
          oui="Oui, c'est conclu"
          className="rounded-lg border border-emerald-400 px-3 py-2 text-sm hover:bg-neutral-50"
        >
          <p>L&apos;entreprise est d&apos;accord, mais n&apos;a pas encore signé. Aucune commission n&apos;est créée à cette étape.</p>
        </BoutonConfirme>
      )}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          setDemande(true);
        }}
        className="flex flex-wrap items-end gap-2"
      >
        <select required aria-label="Plan signé" value={planId} onChange={(e) => setPlanId(e.target.value)} className={CHAMP}>
          <OptionsPlans plans={plans} />
        </select>
        <input type="date" aria-label="Date de signature" value={signeLe} onChange={(e) => setSigneLe(e.target.value)} className={CHAMP} />
        <button
          type="submit"
          disabled={enCours}
          className="rounded-lg bg-emerald-700 px-3 py-2 text-sm font-medium text-white hover:bg-emerald-800 disabled:opacity-50"
        >
          {enCours ? "Un instant…" : "Signé"}
        </button>
      </form>
      <div className="ml-auto">
        <BoutonConfirme
          action={() => avancerRelais(id, "perdu")}
          libelle="Perdu"
          titre={`Noter ${client} comme perdu ?`}
          oui="Oui, c'est perdu"
          danger
          className="rounded-lg px-3 py-2 text-sm text-neutral-500 hover:underline"
        >
          <p>L&apos;entreprise passe dans « Terminés », et {appelant} la verra comme perdue.</p>
        </BoutonConfirme>
      </div>
      {demande && plan && (
        <ConfirmerSignature
          client={client}
          appelant={appelant}
          plan={plan}
          signeLe={signeLe}
          surNon={() => setDemande(false)}
          surOui={() => {
            setDemande(false);
            envoyer(() => signerRelais(id, plan.id, signeLe));
          }}
        />
      )}
    </div>
  );
}
