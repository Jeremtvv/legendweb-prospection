"use client";

import { useActionState } from "react";
import { type EtatMessage, envoyerMessage } from "./actions";

const CHAMP = "rounded-lg border border-neutral-300 bg-transparent px-3 py-2 text-sm outline-none focus:border-neutral-900";

export function NouveauMessage({
  appelant,
  prospects,
  prospect,
}: {
  appelant: string;
  prospects: { id: string; nom: string }[];
  prospect?: string;
}) {
  const [etat, action, enCours] = useActionState<EtatMessage, FormData>(
    (e, f) => envoyerMessage(appelant, e, f),
    { statut: "vide" },
  );
  return (
    <form key={etat.statut === "ok" ? etat.n : 0} action={action} className="flex flex-col gap-3">
      <textarea name="texte" rows={3} placeholder="Ton message, ta question…" className={CHAMP} />
      <div className="flex flex-wrap items-center gap-3">
        <select name="prospect" defaultValue={prospect ?? ""} className={`${CHAMP} max-w-xs`}>
          <option value="">Message général</option>
          {prospects.map((p) => (
            <option key={p.id} value={p.id}>
              À propos de : {p.nom}
            </option>
          ))}
        </select>
        <button
          type="submit"
          disabled={enCours}
          className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-800 disabled:opacity-50"
        >
          {enCours ? "Envoi…" : "Envoyer"}
        </button>
        {etat.statut === "erreur" && <p className="text-sm text-red-700">{etat.message}</p>}
      </div>
    </form>
  );
}
