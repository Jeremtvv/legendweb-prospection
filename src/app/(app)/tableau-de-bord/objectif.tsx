"use client";

import { useEffect, useRef, useState } from "react";
import { Icone } from "@/components/icones";
import { Ligne } from "@/components/ligne";
import { fixerObjectif } from "./actions";

const PAS = 10;

// L'objectif d'appels de la semaine : c'est l'appelant qui se le fixe, personne ne le lui impose.
// Les boutons − et + changent le chiffre tout de suite ; il est enregistré une fois qu'on s'arrête d'appuyer.
export function Objectif({ appels, objectif, detail }: { appels: number; objectif: number | null; detail: string }) {
  const [vise, setVise] = useState(objectif ?? 0);
  const [erreur, setErreur] = useState<string | null>(null);
  const attente = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => void (attente.current && clearTimeout(attente.current)), []);

  function changer(n: number) {
    const v = Math.min(1000, Math.max(0, n));
    setVise(v);
    setErreur(null);
    if (attente.current) clearTimeout(attente.current);
    attente.current = setTimeout(async () => {
      const f = new FormData();
      f.set("appels", String(v));
      try {
        setErreur(await fixerObjectif(f));
      } catch {
        setErreur("L'objectif n'a pas pu être enregistré. Réessaie.");
      }
    }, 500);
  }

  const bouton = "b flex size-11 cursor-pointer items-center justify-center rounded-[14px] bg-actif text-2xl leading-none disabled:opacity-40";
  return (
    <section className="carte flex flex-col gap-3.5 py-6!">
      <div className="flex items-center justify-between gap-3">
        <h2 className="t-petit">Ma semaine</h2>
        <span className="flex gap-1.5">
          <button type="button" aria-label="Baisser mon objectif" disabled={vise <= 0} onClick={() => changer(Math.ceil(vise / PAS) * PAS - PAS)} className={bouton}>
            −
          </button>
          <button type="button" aria-label="Monter mon objectif" onClick={() => changer(Math.floor(vise / PAS) * PAS + PAS)} className={bouton}>
            <Icone nom="plus" taille={20} />
          </button>
        </span>
      </div>
      <p aria-live="polite" className="text-[17px] text-doux tabular-nums">
        <span className="chiffre text-[40px] leading-tight text-clair">{appels}</span> appel{appels > 1 ? "s" : ""}
        {vise > 0 ? ` sur ${vise}` : " cette semaine"}
      </p>
      {vise > 0 && <Ligne part={(appels / vise) * 100} />}
      <p className="text-base text-doux">{vise > 0 && appels >= vise ? "Objectif atteint, bravo !" : vise > 0 ? detail : "Appuie sur + pour te fixer un objectif."}</p>
      {erreur && <p role="alert" className="text-base text-danger">{erreur}</p>}
    </section>
  );
}
