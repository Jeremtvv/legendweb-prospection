"use client";

import { useActionState } from "react";
import { demanderVersement, type EtatDemande } from "./actions";

export function DemandeVersement({ disponible }: { disponible: number }) {
  const [etat, action, enCours] = useActionState<EtatDemande, FormData>(demanderVersement, { statut: "vide" });
  return (
    <form action={action} className="flex flex-wrap items-end gap-3">
      <label className="flex flex-col gap-1 text-sm">
        Montant à retirer (€)
        <input
          name="montant"
          inputMode="decimal"
          defaultValue={disponible > 0 ? String(disponible).replace(".", ",") : ""}
          className="w-36 rounded-lg border border-neutral-300 bg-transparent px-3 py-2"
        />
      </label>
      <button
        type="submit"
        disabled={enCours || disponible <= 0}
        className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-800 disabled:opacity-50"
      >
        {enCours ? "Envoi…" : "Demander un versement"}
      </button>
      {etat.statut === "erreur" && <p className="w-full text-sm text-red-700">{etat.message}</p>}
      {etat.statut === "ok" && (
        <p className="w-full rounded-lg bg-green-50 px-4 py-3 text-sm text-green-800">
          Demande envoyée, facture n° {etat.numero} prête ci-dessous. Le virement arrive dès que Legend Web l&apos;a fait.
        </p>
      )}
    </form>
  );
}
