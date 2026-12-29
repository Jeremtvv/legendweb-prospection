"use client";

import { startTransition, useActionState, useState } from "react";
import { ConfirmerSignature, OptionsPlans, type PlanSignature } from "@/components/confirmer-signature";
import { type EtatRelais, signerClient } from "./actions";

const CHAMP = "rounded-lg border border-neutral-300 bg-transparent px-3 py-2 text-sm";

// Réservé aux responsables : le client a signé, sa commission va à l'appelant choisi.
export function FormulaireSignature({
  prospectId,
  client,
  appelants,
  propose,
  plans,
}: {
  prospectId: string;
  client: string;
  appelants: { email: string; nom: string; role: string }[];
  propose: string;
  plans: PlanSignature[];
}) {
  const [etat, action, enCours] = useActionState<EtatRelais, FormData>(signerClient.bind(null, prospectId), { statut: "vide" });
  // Ce qui est rempli, en attente du « oui ».
  const [saisie, setSaisie] = useState<FormData | null>(null);
  const plan = saisie && plans.find((p) => p.id === saisie.get("plan"));
  const trouveur = saisie && appelants.find((a) => a.email === saisie.get("appelant"));
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        setSaisie(new FormData(e.currentTarget));
      }}
      className="flex flex-wrap items-end gap-3"
    >
      <label className="flex max-w-full min-w-0 flex-col gap-1 text-sm">
        Trouvé par
        <select name="appelant" required defaultValue={propose} className={`${CHAMP} max-w-full`}>
          <option value="" disabled>
            Choisir…
          </option>
          {appelants.map((a) => (
            <option key={a.email} value={a.email}>
              {a.nom}
              {a.role === "stagiaire" && " (stagiaire, sans commission)"}
            </option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-1 text-sm">
        Plan
        <select name="plan" required defaultValue="" className={CHAMP}>
          <OptionsPlans plans={plans} />
        </select>
      </label>
      <label className="flex flex-col gap-1 text-sm">
        Signé le
        <input type="date" name="signe_le" className={CHAMP} />
      </label>
      <button
        type="submit"
        disabled={enCours}
        className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-800 disabled:opacity-50"
      >
        {enCours ? "Enregistrement…" : "Enregistrer la signature"}
      </button>
      {etat.statut === "erreur" && <p role="alert" className="w-full text-sm text-red-700">{etat.message}</p>}
      {saisie && plan && trouveur && (
        <ConfirmerSignature
          client={client}
          appelant={trouveur.nom}
          stagiaire={trouveur.role === "stagiaire"}
          plan={plan}
          signeLe={String(saisie.get("signe_le") ?? "")}
          surNon={() => setSaisie(null)}
          surOui={() => {
            setSaisie(null);
            startTransition(() => action(saisie));
          }}
        />
      )}
    </form>
  );
}
