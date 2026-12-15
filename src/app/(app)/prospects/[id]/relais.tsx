"use client";

import { useActionState } from "react";
import { type EtatRelais, ajouterAlerte, transmettreProspect } from "./actions";

const CHAMP = "rounded-lg border border-neutral-300 bg-transparent px-3 py-2 text-sm outline-none focus:border-neutral-900";

// L'appelant transmet son prospect chaud : la note en trois parties évite d'avoir à s'appeler.
export function FormulaireRelais({ prospectId }: { prospectId: string }) {
  const [etat, action, enCours] = useActionState<EtatRelais, FormData>(
    (e, f) => transmettreProspect(prospectId, e, f),
    { statut: "vide" },
  );
  if (etat.statut === "ok") {
    return <p className="rounded-lg bg-green-50 px-4 py-3 text-sm text-green-800">Transmis. Les responsables prennent la suite.</p>;
  }
  return (
    <form action={action} className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-4 text-sm">
        <label className="flex items-center gap-2">
          <input type="radio" name="chaleur" value="chaud" defaultChecked /> Prospect chaud
        </label>
        <label className="flex items-center gap-2">
          <input type="radio" name="chaleur" value="a_negocier" /> À négocier
        </label>
      </div>
      <label className="flex flex-col gap-1 text-sm">
        Pourquoi il est chaud
        <textarea name="pourquoi" rows={2} required placeholder="Il n'a pas de site, il perd des clients face au concurrent d'à côté…" className={CHAMP} />
      </label>
      <label className="flex flex-col gap-1 text-sm">
        Résumé de l&apos;appel
        <textarea name="resume" rows={3} required placeholder="Ce qui s'est dit, son prénom, ses questions, ses objections…" className={CHAMP} />
      </label>
      <label className="flex flex-col gap-1 text-sm">
        Ce qui a été convenu
        <textarea name="convenu" rows={2} required placeholder="Il attend votre appel, il veut le plan Pro, budget évoqué…" className={CHAMP} />
      </label>
      <label className="flex flex-col gap-1 text-sm sm:w-72">
        Meilleur moment pour le rappeler (facultatif)
        <input type="datetime-local" name="creneau" className={CHAMP} />
      </label>
      <div>
        <button
          type="submit"
          disabled={enCours}
          className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-800 disabled:opacity-50"
        >
          {enCours ? "Envoi…" : "Transmettre aux responsables"}
        </button>
      </div>
      {etat.statut === "erreur" && <p className="text-sm text-red-700">{etat.message}</p>}
    </form>
  );
}

// « Me rappeler le … à … » : une alerte personnelle, qui revient dans les appels du jour.
export function FormulaireAlerte({ prospectId }: { prospectId: string }) {
  const [etat, action, enCours] = useActionState<EtatRelais, FormData>(
    (e, f) => ajouterAlerte(prospectId, e, f),
    { statut: "vide" },
  );
  return (
    <form key={etat.statut} action={action} className="flex flex-wrap items-end gap-3">
      <label className="flex flex-col gap-1 text-sm">
        Me rappeler le
        <input type="datetime-local" name="le" required className={CHAMP} />
      </label>
      <label className="flex flex-1 flex-col gap-1 text-sm">
        Pour quoi (facultatif)
        <input name="note" placeholder="Le rappeler après son rendez-vous…" className={CHAMP} />
      </label>
      <button
        type="submit"
        disabled={enCours}
        className="rounded-lg border border-neutral-300 px-4 py-2 text-sm hover:bg-neutral-50 disabled:opacity-50"
      >
        Programmer l&apos;alerte
      </button>
      {etat.statut === "erreur" && <p className="w-full text-sm text-red-700">{etat.message}</p>}
      {etat.statut === "ok" && <p className="w-full text-sm text-green-700">Alerte programmée.</p>}
    </form>
  );
}
