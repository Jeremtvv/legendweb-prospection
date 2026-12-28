"use client";

import { useState } from "react";
import { Icone } from "@/components/icones";

export type Personne = {
  email: string;
  nom: string;
  enLigne: boolean;
  vu: string;
  aujourdhui: string;
  semaine: string;
  passages: { cle: string; jour: string; heures: string; duree: string }[];
  actions: { cle: string; quand: string; quoi: string; detail: string }[];
};

const BORDS = "px-[clamp(16px,2.5vw,28px)]";
const COLONNES = "grid items-center gap-x-3.5 gap-y-1 md:gap-x-6 grid-cols-[minmax(0,1fr)_auto_20px] md:grid-cols-[minmax(0,1.5fr)_1.3fr_1fr_1fr_20px]";

// Une ligne par personne, qui s'ouvre sur ses connexions et ses dernières actions.
export function ListeConnexions({ personnes }: { personnes: Personne[] }) {
  const [ouvert, setOuvert] = useState<string | null>(personnes[0]?.email ?? null);
  return (
    <section className="overflow-hidden rounded-[28px] bg-carte py-2">
      <div aria-hidden className={`${COLONNES} ${BORDS} py-3.5 text-[15px] text-doux max-md:hidden`}>
        <span>Personne</span>
        <span>Dernière connexion</span>
        <span>Temps aujourd&apos;hui</span>
        <span>Temps cette semaine</span>
      </div>
      <ul className="tabular-nums">
        {personnes.map((p) => {
          const o = ouvert === p.email;
          return (
            <li key={p.email} className="border-t-[1.5px] border-actif max-md:first:border-t-0">
              <button
                type="button"
                aria-expanded={o}
                onClick={() => setOuvert(o ? null : p.email)}
                className={`${COLONNES} ${BORDS} min-h-[76px] w-full cursor-pointer py-3.5 text-left text-[17px] transition-colors hover:bg-actif`}
              >
                <span className="min-w-0 text-lg font-semibold break-words">{p.nom}</span>
                <span className={`flex items-center gap-2.5 max-md:col-start-1 max-md:row-start-2 ${p.enLigne ? "text-vert" : "text-doux"}`}>
                  <span aria-hidden className={`size-2.5 shrink-0 rounded-full ${p.enLigne ? "bg-vert" : "bg-bord"}`} />
                  <span className="sr-only">Dernière connexion : </span>
                  {p.vu}
                </span>
                <span className="font-semibold whitespace-nowrap max-md:col-start-2 max-md:row-start-1">
                  <span className="sr-only">Aujourd&apos;hui : </span>
                  {p.aujourdhui}
                </span>
                <span className="whitespace-nowrap max-md:col-start-1 max-md:row-start-3 max-md:text-base max-md:text-doux">
                  {p.semaine}
                  <span className="md:sr-only"> cette semaine</span>
                </span>
                <span aria-hidden className={`text-doux transition-transform duration-200 max-md:col-start-3 max-md:row-start-1 ${o ? "rotate-180" : ""}`}>
                  <Icone nom="bas" taille={20} />
                </span>
              </button>
              <div className="tiroir" data-ouvert={o} inert={!o}>
                <div>
                  <div className={`${BORDS} grid gap-x-12 gap-y-5 pb-[18px] text-base text-doux md:grid-cols-2`}>
                    <Suite vide="Aucune connexion enregistrée." titre="Connexions">
                      {p.passages.map((v) => (
                        <li key={v.cle} className="flex flex-wrap gap-x-[clamp(8px,1.7vw,24px)] gap-y-1 py-2">
                          <span className="min-w-[84px]">{v.jour}</span>
                          <span className="w-[164px] text-clair">{v.heures}</span>
                          <span>{v.duree}</span>
                        </li>
                      ))}
                    </Suite>
                    <Suite vide="Aucune action importante enregistrée." titre="Actions importantes">
                      {p.actions.map((a) => (
                        <li key={a.cle} className="flex flex-wrap gap-x-[clamp(8px,1.7vw,24px)] gap-y-0.5 py-2">
                          <span className="min-w-[164px]">{a.quand}</span>
                          <span className="min-w-0 flex-[1_1_200px] break-words">
                            <span className="text-clair">{a.quoi}</span>
                            {a.detail && ` : ${a.detail}`}
                          </span>
                        </li>
                      ))}
                    </Suite>
                  </div>
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

const VISIBLES = 5;

function Suite({ titre, vide, children }: { titre: string; vide: string; children: React.ReactNode[] }) {
  const [tout, setTout] = useState(false);
  return (
    <div className="min-w-0">
      <h2 className="t-petit text-doux">{titre}</h2>
      {children.length ? <ul>{tout ? children : children.slice(0, VISIBLES)}</ul> : <p className="py-2">{vide}</p>}
      {children.length > VISIBLES && (
        <button type="button" onClick={() => setTout(!tout)} className="bouton-lien">
          {tout ? "Voir moins" : "Voir tout"}
        </button>
      )}
    </div>
  );
}
