"use client";

import { useActionState } from "react";
import { enregistrerContact, type EtatContact } from "./actions";

const ETAT_INITIAL: EtatContact = { statut: "vide" };

export function FormulaireContact({
  prospectId,
  telephone,
  site,
}: {
  prospectId: string;
  telephone: string;
  site: string;
}) {
  const [etat, action, enCours] = useActionState(enregistrerContact.bind(null, prospectId), ETAT_INITIAL);

  return (
    <form action={action} className="mt-4 flex flex-col gap-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="flex flex-col gap-1 text-sm">
          Téléphone
          <input
            type="tel"
            name="telephone"
            defaultValue={etat.statut === "erreur" ? etat.telephone : telephone}
            placeholder="01 23 45 67 89"
            className="rounded-lg border border-neutral-300 px-3 py-2 outline-none focus:border-neutral-900"
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          Site web
          <input
            type="text"
            name="site"
            defaultValue={etat.statut === "erreur" ? etat.site : site}
            placeholder="www.exemple.fr"
            className="rounded-lg border border-neutral-300 px-3 py-2 outline-none focus:border-neutral-900"
          />
        </label>
      </div>
      <div className="flex flex-wrap items-center gap-4">
        <button
          type="submit"
          disabled={enCours}
          className="rounded-lg bg-neutral-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-40"
        >
          {enCours ? "Enregistrement…" : "Enregistrer"}
        </button>
        {etat.statut === "ok" && !enCours && <p className="text-sm text-green-700">Enregistré.</p>}
        {etat.statut === "erreur" && <p className="text-sm text-red-700">{etat.message}</p>}
      </div>
    </form>
  );
}
