"use client";

import { useActionState, useState } from "react";
import { fixerObjectif } from "./actions";

// L'objectif d'appels de la semaine : c'est l'appelant qui se le fixe, personne ne le lui impose.
export function Objectif({ appels, objectif }: { appels: number; objectif: number | null }) {
  const [ouvert, setOuvert] = useState(false);
  const [erreur, action, enCours] = useActionState(async (_e: string | null, f: FormData) => {
    const r = await fixerObjectif(f);
    if (!r) setOuvert(false);
    return r;
  }, null);

  return (
    <div className="mt-3 text-sm">
      <p>
        <span className="text-3xl font-semibold text-emerald-700">{appels}</span>{" "}
        {objectif ? `appel${appels > 1 ? "s" : ""} sur ${objectif}` : `appel${appels > 1 ? "s" : ""} cette semaine`}
        {objectif && appels >= objectif && <span className="text-emerald-700"> · objectif atteint, bravo !</span>}
      </p>
      {objectif && (
        <div className="mt-2 h-2 w-full rounded-full bg-neutral-200">
          <div
            className="h-2 rounded-full bg-emerald-600"
            style={{ width: `${Math.min(100, Math.max(3, Math.round((appels / objectif) * 100)))}%` }}
          />
        </div>
      )}
      {ouvert ? (
        <form action={action} className="mt-3 flex flex-wrap items-center gap-2">
          <label className="flex items-center gap-2">
            Mon objectif d&apos;appels par semaine
            <input
              name="appels"
              type="number"
              min={0}
              max={1000}
              defaultValue={objectif ?? 20}
              className="w-20 rounded-lg border border-neutral-300 bg-transparent px-2 py-1"
            />
          </label>
          <button type="submit" disabled={enCours} className="rounded-lg border border-neutral-300 px-3 py-1 hover:bg-neutral-50">
            Enregistrer
          </button>
        </form>
      ) : (
        <button type="button" onClick={() => setOuvert(true)} className="mt-2 text-neutral-600 underline">
          {objectif ? "Changer mon objectif" : "Me fixer un objectif"}
        </button>
      )}
      {erreur && <p className="mt-1 text-red-700">{erreur}</p>}
    </div>
  );
}
