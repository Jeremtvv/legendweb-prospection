"use client";

import Link from "next/link";
import { useState } from "react";
import { cocherDemarrage } from "@/app/(app)/tableau-de-bord/actions";
import { Icone } from "@/components/icones";

// cle : étape que l'appelant coche lui-même ; sans clé, le site voit tout seul qu'elle est faite.
export type Etape = {
  cle?: string;
  nom: string;
  duree: string;
  titre: string;
  texte: string;
  bouton: string;
  lien: string;
  fait: boolean;
};

// Le premier jour : les étapes sur une ligne verticale, et la carte verte pour celle qu'on fait maintenant.
export function PremierJour({ prenom, etapes }: { prenom: string; etapes: Etape[] }) {
  const suivante = etapes.findIndex((e) => !e.fait);
  const [choisie, setChoisie] = useState<number | null>(null);
  const c = choisie ?? Math.max(0, suivante);
  const e = etapes[c];
  const faites = etapes.filter((x) => x.fait).length;

  return (
    <>
      <div className="flex flex-col gap-2.5">
        <h1>Bienvenue dans l&apos;équipe, {prenom}</h1>
        <p className="text-[19px] text-doux">
          {faites === 0
            ? `${etapes.length} étapes pour bien démarrer. On commence par celle en vert.`
            : `${faites} étape${faites > 1 ? "s" : ""} sur ${etapes.length} ${faites > 1 ? "sont faites" : "est faite"}. La suite est en vert.`}
        </p>
      </div>
      <div className="flex flex-wrap items-stretch gap-5">
        <ol className="flex flex-[1_1_360px] flex-col gap-1 rounded-[28px] bg-carte p-4 sm:p-5">
          {etapes.map((x, k) => (
            <li key={x.nom} className="relative">
              {k < etapes.length - 1 && (
                <span aria-hidden className={`glisse absolute top-11 left-7 h-9 w-1 ${x.fait ? "bg-vert" : "bg-bord"}`} />
              )}
              <button
                type="button"
                onClick={() => setChoisie(k)}
                aria-current={k === c ? "step" : undefined}
                className={`relative flex min-h-16 w-full cursor-pointer items-center gap-4 rounded-[18px] px-4 text-left text-[17px] transition-colors hover:bg-actif ${
                  k === c ? "font-semibold text-clair" : "font-medium text-doux"
                }`}
              >
                <span
                  className={`glisse flex size-7 shrink-0 items-center justify-center rounded-full text-encre ${
                    x.fait ? "bg-vert" : k === c ? "bg-ambre" : "bg-bord"
                  }`}
                >
                  {x.fait && <Icone nom="coche" taille={18} className="surgit" />}
                </span>
                {x.nom}
                {x.fait && <span className="sr-only"> (fait)</span>}
              </button>
            </li>
          ))}
        </ol>
        <section key={c} aria-live="polite" className="carte-verte suivante flex-[999_1_520px] sm:p-12!">
          <span className="text-[17px] font-semibold text-encre-douce">{e.duree}</span>
          <h2 className="t-hero">{e.titre}</h2>
          <p className="max-w-[600px] text-xl leading-normal text-pretty text-encre-douce">{e.texte}</p>
          <div className="mt-auto flex flex-wrap items-center gap-3 pt-4">
            <Link href={e.lien} className="bouton bouton-grand">
              {e.bouton}
              <Icone nom="droite" />
            </Link>
            {e.fait ? (
              <span className="pastille min-h-11! text-[17px]!">
                <Icone nom="coche" taille={20} />
                C&apos;est fait
              </span>
            ) : (
              e.cle && (
                <form
                  action={async (f) => {
                    await cocherDemarrage(f);
                    setChoisie(null);
                  }}
                >
                  <input type="hidden" name="cle" value={e.cle} />
                  <button type="submit" className="bouton-2 bouton-grand">
                    C&apos;est fait
                  </button>
                </form>
              )
            )}
          </div>
        </section>
      </div>
    </>
  );
}
