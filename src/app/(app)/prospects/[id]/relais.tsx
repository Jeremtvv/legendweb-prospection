"use client";

import { useActionState, useState } from "react";
import { ChoixDate } from "@/components/choix-date";
import { type EtatRelais, changerDate, transmettreProspect } from "./actions";

const CHAMP = "rounded-lg border border-neutral-300 bg-transparent px-3 py-2 text-sm outline-none focus:border-neutral-900";

// L'appelant transmet son prospect chaud : la note en trois parties évite d'avoir à s'appeler.
// resume : la note du dernier appel, pour ne pas la retaper.
export function FormulaireRelais({ prospectId, resume = "" }: { prospectId: string; resume?: string }) {
  const [etat, action, enCours] = useActionState<EtatRelais, FormData>(
    (e, f) => transmettreProspect(prospectId, e, f),
    { statut: "vide" },
  );
  if (etat.statut === "ok") {
    return <p className="rounded-lg bg-green-50 px-4 py-3 text-sm text-green-800">Transmis. Les responsables prennent la suite, et le prospect reste à ton nom.</p>;
  }
  return (
    <form action={action} className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-4 text-sm">
        <label className="flex items-center gap-2">
          <input type="radio" name="chaleur" value="chaud" defaultChecked /> Prospect chaud
        </label>
        <label className="flex items-center gap-2">
          <input type="radio" name="chaleur" value="a_negocier" /> À convaincre
        </label>
      </div>
      <label className="flex flex-col gap-1 text-sm">
        Pourquoi il est chaud
        <textarea name="pourquoi" rows={2} required placeholder="Son site sort mal sur Google, il veut plus de clients dans sa ville…" className={CHAMP} />
      </label>
      <label className="flex flex-col gap-1 text-sm">
        Résumé de l&apos;appel
        <textarea name="resume" rows={3} required defaultValue={resume} placeholder="Ce qui s'est dit, son prénom, ses questions, ses objections…" className={CHAMP} />
      </label>
      <label className="flex flex-col gap-1 text-sm">
        Ce qui a été convenu
        <textarea name="convenu" rows={2} required placeholder="Il veut comprendre son audit, il attend votre appel jeudi après-midi…" className={CHAMP} />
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

// Déplacer le prochain appel sans noter de nouvel appel.
export function ChangerDate({ prospectId }: { prospectId: string }) {
  const [le, setLe] = useState("");
  const [ouvert, setOuvert] = useState(false);
  const [etat, action, enCours] = useActionState<EtatRelais, FormData>(
    async (e, f) => {
      const r = await changerDate(prospectId, e, f);
      if (r.statut === "ok") setOuvert(false);
      return r;
    },
    { statut: "vide" },
  );
  if (!ouvert) {
    return (
      <button type="button" onClick={() => setOuvert(true)} className="text-sm text-neutral-600 underline">
        Changer la date
      </button>
    );
  }
  return (
    <form action={action} className="mt-3 flex flex-col gap-3 rounded-xl bg-neutral-50 p-4">
      <ChoixDate nom="le" libelle="Nouvelle date" valeur={le} changer={setLe} />
      <div className="flex gap-3">
        <button
          type="submit"
          disabled={enCours}
          className="rounded-lg border border-neutral-300 px-4 py-2 text-sm hover:bg-neutral-100 disabled:opacity-50"
        >
          {enCours ? "Enregistrement…" : "Enregistrer la date"}
        </button>
        <button type="button" onClick={() => setOuvert(false)} className="text-sm text-neutral-500 hover:underline">
          Fermer
        </button>
      </div>
      {etat.statut === "erreur" && <p className="text-sm text-red-700">{etat.message}</p>}
    </form>
  );
}
