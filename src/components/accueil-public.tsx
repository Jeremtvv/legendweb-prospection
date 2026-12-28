"use client";

import { useState, type ReactNode } from "react";
import { Icone } from "@/components/icones";

// Un faux appel, pour voir comment ça se passe. Chaque choix mène à une autre étape.
const ETAPES: { pas: number; qui: string; texte: string; choix: [string, number][] }[] = [
  { pas: 1, qui: "Ta fiche", texte: "Plomberie Marchetti, à Clamart. Son site met 9 secondes à s'ouvrir sur un téléphone.", choix: [["Appeler", 1]] },
  {
    pas: 2,
    qui: "Tu lis à l'écran",
    texte: "« Bonjour, je suis bien avec Paolo Marchetti ? J'ai vu que votre site est long à s'ouvrir sur téléphone. »",
    choix: [["Il répond « Je n'ai pas le temps »", 2], ["Il répond « Ah bon ? »", 3]],
  },
  {
    pas: 3,
    qui: "L'outil te souffle la suite",
    texte: "« Je comprends. Quel serait le meilleur moment pour vous rappeler deux minutes ? »",
    choix: [["Il dit « Jeudi matin »", 4]],
  },
  {
    pas: 3,
    qui: "L'outil te souffle la suite",
    texte: "« On propose un audit gratuit : vous voyez où vous en êtes sur Google. Je vous donne le lien ? »",
    choix: [["Il dit « Allez-y »", 5]],
  },
  { pas: 4, qui: "C'est noté", texte: "Son rappel t'attendra jeudi à 10 h. Tu n'as rien à retenir.", choix: [["Recommencer", 0]] },
  {
    pas: 4,
    qui: "Bravo",
    texte: "Tu le transmets à l'équipe, qui s'occupe de la signature. La commission est pour toi.",
    choix: [["Recommencer", 0]],
  },
];

export function Hero({ bouton }: { bouton: ReactNode }) {
  const [etape, setEtape] = useState(0);
  const [bouge, setBouge] = useState(false);
  const e = ETAPES[etape];
  const part = `${((e.pas - 1) / 3) * 100}%`;
  const aller = (k: number) => {
    setBouge(true);
    setEtape(k);
  };
  function essayer() {
    aller(etape === 0 ? 1 : 0);
    // Sur téléphone, la carte est sous le texte.
    const doux = !matchMedia("(prefers-reduced-motion: reduce)").matches;
    document.getElementById("essai")?.scrollIntoView({ block: "nearest", behavior: doux ? "smooth" : "auto" });
  }
  return (
    <section className="flex flex-wrap items-center gap-x-14 gap-y-10">
      <div className="flex min-w-0 flex-[1_1_min(520px,100%)] flex-col gap-7">
        <h1 className="text-[clamp(44px,5.8vw,80px)]! leading-[1.02]!">Fais connaître Legend Web, gagne une commission à chaque client</h1>
        <p className="max-w-[560px] text-xl leading-normal text-doux">
          Tu proposes à des entreprises un audit gratuit de leur visibilité sur Google et dans ChatGPT. Si elles signent, tu
          es payé, puis encore chaque mois où elles restent.
        </p>
        <div className="flex flex-wrap gap-3">
          {bouton}
          <button type="button" onClick={essayer} className="bouton-2 min-h-16! rounded-[20px]! px-[26px]! text-lg!">
            Essayer un appel
          </button>
        </div>
      </div>
      <div
        id="essai"
        role="group"
        aria-label="Essai d'un appel"
        className="carte-verte min-h-[520px] flex-[1_1_min(440px,100%)] scroll-mt-24 scroll-mb-6 gap-5!"
      >
        <div className="flex items-center justify-between gap-3 text-base font-semibold">
          <span>Un appel pour essayer</span>
          <span className="tabular-nums">{e.pas} sur 4</span>
        </div>
        <div aria-hidden className="relative mx-2.5 h-5">
          <span className="absolute inset-x-0 top-2 h-1 rounded bg-[#9dc67a]" />
          <span className="glisse absolute top-2 left-0 h-1 rounded bg-encre" style={{ width: part }} />
          <span className="glisse absolute top-0 -ml-2.5 size-5 rounded-full bg-ambre" style={{ left: part }} />
        </div>
        <div aria-live="polite" className="flex flex-1 flex-col justify-center">
          <div key={etape} className={`flex flex-col gap-3.5 ${bouge ? "suivante" : ""}`}>
            <span className="text-[17px] font-semibold text-encre-douce">{e.qui}</span>
            <p className="text-[clamp(26px,2.6vw,34px)] leading-[1.2] font-semibold tracking-[-0.015em] text-pretty">{e.texte}</p>
          </div>
        </div>
        <div key={`c${etape}`} className={`flex flex-col gap-2.5 ${bouge ? "suivante" : ""}`}>
          {e.choix.map(([texte, k]) => (
            <button key={texte} type="button" onClick={() => aller(k)} className="bouton min-h-[60px]! rounded-[20px]! text-lg!">
              {texte}
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}

export function Questions({ questions }: { questions: { q: string; r: string }[] }) {
  const [ouverte, setOuverte] = useState(0);
  return (
    <div className="flex min-w-0 flex-[2_1_min(560px,100%)] flex-col">
      {questions.map((x, k) => {
        const o = k === ouverte;
        return (
          <div key={x.q} className="border-b-[1.5px] border-actif">
            <h3>
              <button
                type="button"
                aria-expanded={o}
                onClick={() => setOuverte(o ? -1 : k)}
                className="flex min-h-20 w-full cursor-pointer items-center justify-between gap-5 py-3 text-left text-[21px] font-semibold transition-colors hover:text-vert"
              >
                {x.q}
                <span aria-hidden className={`shrink-0 text-vert transition-transform duration-200 ${o ? "rotate-45" : ""}`}>
                  <Icone nom="plus" taille={26} />
                </span>
              </button>
            </h3>
            <div className="tiroir" data-ouvert={o} inert={!o}>
              <div>
                <p className="max-w-[640px] pb-7 text-lg leading-[1.55] text-doux">{x.r}</p>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
