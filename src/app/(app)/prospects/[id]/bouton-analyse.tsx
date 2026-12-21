"use client";

import { useActionState } from "react";
import { lancerAnalyseSite } from "./actions";

// Fait l'audit du site. Le résultat reste sur la fiche : à refaire seulement si le site a changé.
export function BoutonAnalyse({ prospectId, dejaFait }: { prospectId: string; dejaFait: boolean }) {
  const [erreur, action, enCours] = useActionState(lancerAnalyseSite.bind(null, prospectId), null);
  return (
    <form action={action} className="flex items-center gap-3">
      {erreur && <span className="text-sm text-red-700">{erreur}</span>}
      <button
        type="submit"
        disabled={enCours}
        className="rounded-lg border border-neutral-300 px-3 py-1.5 text-sm hover:bg-neutral-50 disabled:opacity-40"
      >
        {dejaFait ? "Refaire l'audit" : "Faire l'audit"}
      </button>
    </form>
  );
}
