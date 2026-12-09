"use client";

import { useActionState } from "react";
import { type EtatMessage, envoyerMessage } from "./actions";

const CHAMP = "rounded-lg border border-neutral-300 bg-transparent px-3 py-2 text-sm outline-none focus:border-neutral-900";

// prospect : la conversation de ce prospect ; sans prospect : le fil général de l'appelant.
export function NouveauMessage({ appelant, prospect, indication }: { appelant: string; prospect?: string; indication?: string }) {
  const [etat, action, enCours] = useActionState<EtatMessage, FormData>(
    (e, f) => envoyerMessage(appelant, e, f),
    { statut: "vide" },
  );
  return (
    <form key={etat.statut === "ok" ? etat.n : 0} action={action} className="flex flex-col gap-3">
      {prospect && <input type="hidden" name="prospect" value={prospect} />}
      <textarea name="texte" rows={2} placeholder={indication ?? "Ton message…"} className={CHAMP} />
      <div className="flex flex-wrap items-center gap-3">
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
