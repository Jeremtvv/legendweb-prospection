"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { lancerTacheTest } from "./actions";

// Bouton « Lancer une tâche test » et rafraîchissement automatique toutes les 5 secondes.
export function BoutonsEtat() {
  const router = useRouter();
  const [enCours, demarrer] = useTransition();
  const [erreur, setErreur] = useState<string>();

  useEffect(() => {
    const minuteur = setInterval(() => router.refresh(), 5000);
    return () => clearInterval(minuteur);
  }, [router]);

  return (
    <div className="flex flex-col items-start gap-2">
      <button
        type="button"
        disabled={enCours}
        onClick={() =>
          demarrer(async () => {
            const r = await lancerTacheTest();
            setErreur(r.erreur);
            router.refresh();
          })
        }
        className="rounded-lg bg-neutral-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
      >
        {enCours ? "Envoi…" : "Lancer une tâche test"}
      </button>
      {erreur && <p className="text-sm text-red-700">{erreur}</p>}
    </div>
  );
}
