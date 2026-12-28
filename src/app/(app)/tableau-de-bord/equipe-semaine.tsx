"use client";

import Link from "next/link";
import { useState } from "react";
import { Ligne } from "@/components/ligne";

export type Semaine = { email: string; nom: string; valeurs: [number, number, number] };
const MESURES = ["Appels", "Intéressés", "Transmis"];

// L'équipe sur la même ligne de départ : le point ambre est à qui est devant.
export function EquipeSemaine({ equipe }: { equipe: Semaine[] }) {
  const [m, setM] = useState(0);
  const max = Math.max(...equipe.map((e) => e.valeurs[m]), 1);
  return (
    <section className="carte flex min-w-0 flex-[999_1_600px] flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2>L&apos;équipe cette semaine</h2>
        <div role="group" aria-label="Compter" className="-mx-2 flex gap-1">
          {MESURES.map((t, k) => (
            <button key={t} type="button" aria-pressed={k === m} onClick={() => setM(k)} className="onglet px-3.5!">
              {t}
            </button>
          ))}
        </div>
      </div>
      {equipe.length === 0 && <p className="text-base text-doux">Personne dans l&apos;équipe pour l&apos;instant.</p>}
      {equipe.map((e) => {
        const v = e.valeurs[m];
        const part = `${(v / max) * 100}%`;
        return (
          <Link key={e.email} href={`/equipe/${encodeURIComponent(e.email)}`} className="flex min-h-8 items-center gap-5 text-[17px] hover:text-vert">
            <span className="w-[76px] shrink-0 truncate font-semibold">{e.nom}</span>
            {v > 0 && v < max ? (
              <span aria-hidden className="relative mr-2.5 h-5 flex-1">
                <span className="absolute inset-x-0 top-2 h-1 rounded bg-actif" />
                <span className="glisse absolute top-2 left-0 h-1 rounded bg-vert" style={{ width: part }} />
                <span className="glisse absolute top-0 -ml-2.5 size-5 rounded-full bg-vert" style={{ left: part }} />
              </span>
            ) : (
              <Ligne part={(v / max) * 100} vide={v === 0} className="flex-1" />
            )}
            <span className="w-11 shrink-0 text-right font-semibold tabular-nums">{v}</span>
          </Link>
        );
      })}
    </section>
  );
}
