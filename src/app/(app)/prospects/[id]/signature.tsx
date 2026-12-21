"use client";

import { useActionState } from "react";
import { eur } from "@/lib/commissions";
import { type EtatRelais, signerClient } from "./actions";

const CHAMP = "rounded-lg border border-neutral-300 bg-transparent px-3 py-2 text-sm";

// Réservé aux responsables : le client a signé, sa commission va à l'appelant choisi.
export function FormulaireSignature({
  prospectId,
  appelants,
  propose,
  plans,
}: {
  prospectId: string;
  appelants: { email: string; nom: string }[];
  propose: string;
  plans: { id: string; nom: string; prix_mensuel: number }[];
}) {
  const [etat, action, enCours] = useActionState<EtatRelais, FormData>(signerClient.bind(null, prospectId), { statut: "vide" });
  return (
    <form action={action} className="flex flex-wrap items-end gap-3">
      <label className="flex flex-col gap-1 text-sm">
        Commission pour
        <select name="appelant" required defaultValue={propose} className={CHAMP}>
          <option value="" disabled>
            Choisir…
          </option>
          {appelants.map((a) => (
            <option key={a.email} value={a.email}>
              {a.nom}
            </option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-1 text-sm">
        Plan
        <select name="plan" required className={CHAMP}>
          {plans.map((p) => (
            <option key={p.id} value={p.id}>
              {p.nom} ({eur(Number(p.prix_mensuel))}/mois)
            </option>
          ))}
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
    </form>
  );
}
