"use client";

import { startTransition, useActionState, useEffect, useRef } from "react";
import type { Pitch } from "@/lib/pitch";
import { dateCourte } from "@/lib/recherches";
import { type EtatPitch, preparerPitch } from "./actions";

const ETAT_INITIAL: EtatPitch = { statut: "vide" };

// prepare : pitch écrit avec le dossier d'un responsable, on ne le remplace pas par un pitch automatique.
// auto : en mode appel, le pitch se prépare tout seul quand il manque.
export function BlocPitch({ prospectId, pitch, auto = false, prepare = false }: { prospectId: string; pitch?: Pitch; auto?: boolean; prepare?: boolean }) {
  const [etat, action, enCours] = useActionState(
    (precedent: EtatPitch) => preparerPitch(prospectId, precedent),
    ETAT_INITIAL,
  );
  const lance = useRef(false);
  useEffect(() => {
    if (auto && !pitch && !lance.current) {
      lance.current = true;
      startTransition(() => action());
    }
  }, [auto, pitch, action]);

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-semibold">{prepare ? "Quoi leur dire" : "Pitch"}</h2>
        {!(prepare && pitch) && <form action={action}>
          <button
            type="submit"
            disabled={enCours}
            className="rounded-lg border border-neutral-300 px-3 py-1.5 text-sm hover:bg-neutral-50 disabled:opacity-40"
          >
            {enCours ? "Préparation du pitch…" : pitch ? "Refaire le pitch" : "Préparer le pitch"}
          </button>
        </form>}
      </div>
      {etat.statut === "erreur" && !enCours && <p className="mt-3 text-sm text-red-700">{etat.message}</p>}
      {!pitch ? (
        <p className="mt-3 text-sm text-neutral-500">
          {enCours
            ? "Quelques secondes…"
            : "Prépare ton pitch sur mesure pour cette entreprise, à partir de sa fiche (registre et analyse du site)."}
        </p>
      ) : (
        <div className={`mt-4 flex flex-col gap-4 text-sm ${enCours ? "opacity-50" : ""}`}>
          <Partie titre="Accroche">{pitch.accroche}</Partie>
          {pitch.constats.length > 0 && (
            <Partie titre={prepare ? "Ce que tu as vu sur leur site" : "Constats"}>
              <ul className="flex flex-col gap-1.5">
                {pitch.constats.map((c, i) => (
                  <li key={i}>
                    {c.texte}
                    <span className="block text-xs text-neutral-500">Source : {c.source}</span>
                  </li>
                ))}
              </ul>
            </Partie>
          )}
          <Partie titre="Question d'ouverture">{pitch.question}</Partie>
          <Partie titre={prepare ? "Ce que tu proposes" : "Objectif : l'audit gratuit"}>{pitch.objectif}</Partie>
          {pitch.objections.length > 0 && (
            <Partie titre="Objections">
              <dl className="flex flex-col gap-2">
                {pitch.objections.map((o, i) => (
                  <div key={i}>
                    <dt className="font-medium">« {o.objection} »</dt>
                    <dd className="text-neutral-700">{o.reponse}</dd>
                  </div>
                ))}
              </dl>
            </Partie>
          )}
          <Partie titre="Message de répondeur">{pitch.repondeur}</Partie>
          <p className="text-xs text-neutral-500">
            {prepare
              ? `Écrit le ${dateCourte(pitch.date)} après lecture de leur site.`
              : `Préparé le ${dateCourte(pitch.date)}, à partir de ${pitch.faits} faits de la fiche. À relire : seuls les constats avec une source sont gardés.`}
          </p>
        </div>
      )}
    </div>
  );
}

function Partie({ titre, children }: { titre: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="text-xs font-medium uppercase tracking-wide text-neutral-500">{titre}</p>
      <div className="mt-1 whitespace-pre-line">{children}</div>
    </div>
  );
}
