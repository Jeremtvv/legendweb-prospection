"use client";

import { useActionState, useState } from "react";
import { type EtatQuestion, poserQuestion } from "./actions-questions";

export type QuestionPosee = { id: string; question: string; reponse: string | null };

const IDEES = [
  "Explique-moi le premier point simplement.",
  "Où est-ce que je peux voir ces points sur leur site ?",
  "Comment je l'explique au téléphone, sans mot technique ?",
];

// Réservé aux responsables : les appelants ne voient ni cette zone ni le nom de Claude.
export function Questions({ prospectId, posees, active }: { prospectId: string; posees: QuestionPosee[]; active: boolean }) {
  const [texte, setTexte] = useState("");
  const [etat, action, enCours] = useActionState(async (avant: EtatQuestion, donnees: FormData) => {
    const e = await poserQuestion(prospectId, avant, donnees);
    if (e.statut === "ok") setTexte("");
    return e;
  }, { statut: "vide" } as EtatQuestion);

  return (
    <div>
      <h2 className="text-lg font-semibold">Une question sur cette entreprise ?</h2>
      <p className="mt-1 text-sm text-neutral-600">Claude lit la fiche et leur site, puis te répond. Visible par les responsables seulement.</p>

      {posees.length > 0 && (
        <ol className="mt-4 flex flex-col gap-3 text-sm">
          {posees.map((q) => (
            <li key={q.id} className="rounded-lg bg-neutral-50 p-4">
              <p className="font-medium">{q.question}</p>
              <p className="mt-2 whitespace-pre-line break-words text-neutral-700">{q.reponse}</p>
            </li>
          ))}
        </ol>
      )}

      {active ? (
        <form action={action} className="mt-4 flex flex-col gap-3">
          <div className="flex flex-wrap gap-2">
            {IDEES.map((i) => (
              <button key={i} type="button" disabled={enCours} onClick={() => setTexte(i)} className="rounded-lg border border-neutral-300 px-3 py-1.5 text-left text-sm hover:bg-neutral-50 disabled:opacity-40">
                {i}
              </button>
            ))}
          </div>
          <label className="text-sm">
            <span className="font-medium">Ta question</span>
            <textarea
              name="question"
              required
              maxLength={500}
              rows={3}
              value={texte}
              onChange={(e) => setTexte(e.target.value)}
              readOnly={enCours}
              className="mt-1 block w-full rounded-lg border border-neutral-300 px-3 py-2"
            />
          </label>
          <button type="submit" disabled={enCours || !texte.trim()} className="bouton-2 self-start disabled:opacity-40">
            {enCours ? "Claude lit leur site…" : "Demander"}
          </button>
          {etat.statut === "erreur" && !enCours && (
            <p role="alert" className="text-sm text-red-700">
              {etat.message}
            </p>
          )}
        </form>
      ) : (
        <p className="mt-4 text-sm text-neutral-500">Pas encore activé sur ce serveur.</p>
      )}
    </div>
  );
}
