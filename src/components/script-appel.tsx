"use client";

import { startTransition, useActionState, useEffect, useRef, useState } from "react";
import { type EtatPitch, preparerPitch } from "@/app/(app)/prospects/[id]/actions";
import { BoutonCopier } from "@/components/bouton-copier";
import { Icone } from "@/components/icones";

export type Phrase = { texte: string; aide?: string; lien?: string };
export type EtapeScript = { nom: string; phrases: Phrase[] };
export type ObjectionScript = { q: string; r: string; aide?: string };

const VISIBLES = 6;

// Ce que tu dis pendant l'appel, une phrase à la fois, et les réponses toutes prêtes.
// aPreparer : il n'y a pas encore de pitch sur mesure, on le demande une fois ; les phrases simples servent en attendant.
export function ScriptAppel({
  prospectId,
  etapes,
  objections,
  aPreparer,
  refaire,
}: {
  prospectId: string;
  etapes: EtapeScript[];
  objections: ObjectionScript[];
  aPreparer: boolean;
  refaire: boolean;
}) {
  const [etape, setEtape] = useState(0);
  const [rang, setRang] = useState(0);
  const [obj, setObj] = useState(-1);
  const [toutes, setToutes] = useState(false);
  const [etat, preparer, enCours] = useActionState((e: EtatPitch) => preparerPitch(prospectId, e), { statut: "vide" } as EtatPitch);
  const lance = useRef(false);
  useEffect(() => {
    if (!aPreparer || lance.current) return;
    lance.current = true;
    startTransition(() => preparer());
  }, [aPreparer, preparer]);

  const phrases = etapes[etape].phrases;
  const o = obj >= 0 ? objections[obj] : null;
  const p: Phrase = o ? { texte: o.r, aide: o.aide } : phrases[Math.min(rang, phrases.length - 1)];
  const autre = !o && rang < phrases.length - 1;

  function aller(k: number) {
    setEtape(k);
    setRang(0);
    setObj(-1);
  }
  function suite() {
    if (o) setObj(-1);
    else if (autre) setRang(rang + 1);
    else aller((etape + 1) % etapes.length);
  }

  return (
    <section aria-label="Ce que tu dis" className="flex min-w-0 flex-[999_1_520px] flex-col gap-6 rounded-[28px] bg-carte p-5 sm:px-9 sm:py-8">
      <div className="-mx-2 flex flex-wrap gap-1 sm:gap-2">
        {etapes.map((e, k) => {
          const actif = !o && k === etape;
          return (
            <button
              key={e.nom}
              type="button"
              aria-pressed={actif}
              onClick={() => aller(k)}
              className={`b flex min-h-11 cursor-pointer items-center gap-2.5 rounded-[14px] pr-4 pl-3 text-base font-medium ${actif ? "bg-actif text-clair" : "text-doux hover:text-clair"}`}
            >
              <span aria-hidden className={`glisse size-2.5 rounded-full ${k === etape ? "bg-ambre" : k < etape ? "bg-vert" : "bg-bord"}`} />
              {e.nom}
            </button>
          );
        })}
      </div>

      <div key={`${etape}-${rang}-${obj}`} aria-live="polite" className="entre flex min-h-[180px] flex-1 flex-col justify-center gap-4">
        {o && <span className="text-[17px] font-semibold text-ambre">Tu réponds</span>}
        <p
          className={`max-w-[800px] font-titre leading-[1.24] font-medium tracking-[-0.012em] text-pretty whitespace-pre-line ${
            p.texte.length > 220 ? "text-[22px] sm:text-[26px]" : p.texte.length > 130 ? "text-[25px] sm:text-[32px]" : "text-[28px] sm:text-[38px]"
          }`}
        >
          {p.texte}
        </p>
        {(p.aide || p.lien) && (
          <span className="flex flex-wrap items-center gap-3 text-base text-doux">
            {p.aide}
            {p.lien && (
              <>
                <a href={p.lien} target="_blank" rel="noreferrer" className="text-vert underline underline-offset-4">
                  {p.lien.replace("https://", "")}
                </a>
                <BoutonCopier texte={p.lien} libelle="Copier le lien" />
              </>
            )}
          </span>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
        <button type="button" onClick={suite} className="bouton bg-actif! text-vert! hover:bg-bord!">
          {o ? "Reprendre où j'en étais" : autre ? "Autre chose que tu as vu" : etape < etapes.length - 1 ? "Phrase suivante" : "Revenir au début"}
          <Icone nom="droite" taille={20} />
        </button>
        {autre && (
          <button type="button" onClick={() => aller(etape + 1)} className="bouton-lien">
            Passer à la question
          </button>
        )}
        <span aria-live="polite" className="text-[15px] text-doux">
          {enCours
            ? "Des phrases sur mesure se préparent…"
            : etat.statut === "erreur" && `Pas de phrases sur mesure : ${etat.message.charAt(0).toLowerCase()}${etat.message.slice(1)}`}
        </span>
        {refaire && !enCours && (
          <button type="button" onClick={() => startTransition(() => preparer())} className="bouton-lien text-doux!">
            Refaire mes phrases
          </button>
        )}
      </div>

      <div className="flex flex-col gap-3 border-t-[1.5px] border-actif pt-5">
        <h2 className="t-petit">S&apos;il te dit…</h2>
        <div className="flex flex-wrap gap-2">
          {(toutes ? objections : objections.slice(0, VISIBLES)).map((x, k) => (
            <button
              key={x.q}
              type="button"
              aria-pressed={obj === k}
              onClick={() => setObj(obj === k ? -1 : k)}
              className={`b min-h-11 cursor-pointer rounded-[14px] border-[1.5px] px-4 py-1.5 text-left text-base ${
                obj === k ? "border-ambre bg-ambre-fond text-ambre" : "border-bord hover:border-doux"
              }`}
            >
              {x.q}
            </button>
          ))}
          {objections.length > VISIBLES && (
            <button type="button" onClick={() => setToutes(!toutes)} className="bouton-lien px-3">
              {toutes ? "En voir moins" : `Voir les ${objections.length - VISIBLES} autres`}
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
