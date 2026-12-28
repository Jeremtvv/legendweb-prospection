"use client";

import Link from "next/link";
import { useState } from "react";
import { useEnvoi } from "@/components/avis";
import { Icone } from "@/components/icones";
import { prendrePlusieurs } from "./actions";

export type Libre = { id: string; nom: string; detail: string; lieu: string };

// Les entreprises libres : on en choisit plusieurs, puis on les ajoute d'un coup à ses appels.
export function Prendre({ libres }: { libres: Libre[] }) {
  const [pris, setPris] = useState<Set<string>>(new Set());
  const [ajoutees, setAjoutees] = useState(false);
  const { enCours, envoyer } = useEnvoi();
  const choisies = libres.filter((l) => pris.has(l.id));
  const tout = choisies.length === libres.length;

  function basculer(id: string) {
    setAjoutees(false);
    setPris((s) => {
      const n = new Set(s);
      if (!n.delete(id)) n.add(id);
      return n;
    });
  }

  return (
    <>
      {libres.length > 1 && (
        <button type="button" onClick={() => setPris(new Set(tout ? [] : libres.map((l) => l.id)))} className="bouton-2 self-start">
          {tout ? "Tout retirer" : `Choisir les ${libres.length}`}
        </button>
      )}
      <ul className="grid grid-cols-[repeat(auto-fit,minmax(min(480px,100%),1fr))] gap-3">
        {libres.map((l) => {
          const actif = pris.has(l.id);
          return (
            <li key={l.id} className="entre">
              <button
                type="button"
                aria-pressed={actif}
                disabled={enCours}
                onClick={() => basculer(l.id)}
                className={`b flex min-h-24 w-full cursor-pointer items-center gap-4 rounded-[22px] border-2 px-5 py-4 text-left ${actif ? "border-vert bg-actif" : "border-carte bg-carte"}`}
              >
                <span className={`glisse flex size-8 shrink-0 items-center justify-center rounded-[11px] text-encre ${actif ? "bg-vert" : "bg-bord"}`}>
                  {actif && <Icone nom="coche" taille={20} className="surgit" />}
                </span>
                <span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-4 gap-y-1">
                  <span className="flex min-w-0 flex-[1_1_190px] flex-col gap-1">
                    <span className="text-lg leading-tight font-semibold">{l.nom}</span>
                    <span className="text-[15px] text-doux">{l.detail}</span>
                  </span>
                  <span className="text-base text-doux">{l.lieu}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      {(choisies.length > 0 || ajoutees) && (
        <div className="barre-choix entre">
          {choisies.length > 0 ? (
            <>
              <span className="text-lg font-semibold tabular-nums">
                {choisies.length} entreprise{choisies.length > 1 ? "s choisies" : " choisie"}
              </span>
              <button
                type="button"
                disabled={enCours}
                onClick={() =>
                  envoyer(
                    () => prendrePlusieurs(choisies.map((l) => l.id)),
                    () => {
                      setPris(new Set());
                      setAjoutees(true);
                    },
                  )
                }
                className="bouton min-h-[60px]! text-lg!"
              >
                <Icone nom="plus" taille={22} />
                {enCours ? "Un instant…" : "Ajouter à mes appels"}
              </button>
            </>
          ) : (
            <>
              <span className="flex items-center gap-2.5 text-lg font-semibold">
                <Icone nom="coche" className="surgit text-vert" />
                C&apos;est à toi pendant 15 jours
              </span>
              <Link href="/appels/mode" className="bouton min-h-[60px]! text-lg!">
                <Icone nom="telephone" taille={22} />
                Les appeler maintenant
              </Link>
            </>
          )}
        </div>
      )}
    </>
  );
}
