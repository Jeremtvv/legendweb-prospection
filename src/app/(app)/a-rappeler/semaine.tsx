"use client";

import Link from "next/link";
import { useState } from "react";
import { changerDate } from "@/app/(app)/prospects/[id]/actions";
import { useEnvoi } from "@/components/avis";

export type Groupe = "chaud" | "promis" | "muet";
export type Rappel = {
  id: string;
  groupe: Groupe;
  jour: number; // 0 : aujourd'hui, 1 à 4 : les jours ouvrés suivants, 5 : plus tard
  quand: string;
  nom: string;
  detail: string;
  note: string | null;
  plusTard: { le: string; jour: string } | null;
};

const FILTRES: { cle: "tous" | Groupe; texte: string }[] = [
  { cle: "tous", texte: "Tous" },
  { cle: "chaud", texte: "Ils ont dit oui" },
  { cle: "promis", texte: "Rappels promis" },
  { cle: "muet", texte: "Pas de réponse" },
];
const VISIBLES = 5;

// Les rappels rangés par jour, sur une semaine de travail. En retard ou sans date : aujourd'hui.
export function Semaine({ titre, jours, rappels }: { titre: string; jours: string[]; rappels: Rappel[] }) {
  const [filtre, setFiltre] = useState<"tous" | Groupe>("tous");
  const liste = rappels.filter((r) => filtre === "tous" || r.groupe === filtre);
  const apres = liste.filter((r) => r.jour >= jours.length);

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-4">
        <h1>{titre}</h1>
        <div role="group" aria-label="Filtrer" className="flex flex-wrap gap-1.5">
          {FILTRES.map((f) => (
            <button key={f.cle} type="button" aria-pressed={filtre === f.cle} onClick={() => setFiltre(f.cle)} className="onglet">
              {f.texte}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(224px,100%),1fr))] items-start gap-4">
        {jours.map((nom, j) => (
          <Jour key={nom} nom={nom} aujourdhui={j === 0} rappels={liste.filter((r) => r.jour === j)} />
        ))}
      </div>

      {apres.length > 0 && (
        <details className="carte group py-0!">
          <summary className="flex min-h-16 cursor-pointer items-center text-[17px] font-semibold">Plus tard ({apres.length})</summary>
          <div className="grid grid-cols-[repeat(auto-fill,minmax(min(260px,100%),1fr))] gap-4 pb-7">
            {apres.map((r) => (
              <Carte key={r.id} r={r} surFond />
            ))}
          </div>
        </details>
      )}
    </>
  );
}

function Jour({ nom, aujourdhui, rappels }: { nom: string; aujourdhui: boolean; rappels: Rappel[] }) {
  const [tout, setTout] = useState(false);
  const montres = tout ? rappels : rappels.slice(0, VISIBLES);
  return (
    <section className={`flex flex-col gap-3 ${rappels.length === 0 ? "" : "lg:min-h-[340px]"}`}>
      <h2 className={`flex min-h-8 items-center gap-2.5 text-[17px]! font-semibold ${aujourdhui ? "" : "text-doux"}`}>
        <span aria-hidden className={`size-3 rounded-full ${aujourdhui ? "bg-ambre" : "bg-bord"}`} />
        {nom}
      </h2>
      {montres.map((r) => (
        <Carte key={r.id} r={r} vert={aujourdhui} />
      ))}
      {rappels.length > VISIBLES && (
        <button type="button" onClick={() => setTout(!tout)} className="bouton-lien self-start">
          {tout ? "En voir moins" : `Voir les ${rappels.length - VISIBLES} autres`}
        </button>
      )}
      {rappels.length === 0 && (
        <p className="rounded-3xl border-[1.5px] border-dashed border-bord p-5 text-[15px] text-doux">Rien de prévu</p>
      )}
    </section>
  );
}

function Carte({ r, vert = false, surFond = false }: { r: Rappel; vert?: boolean; surFond?: boolean }) {
  const { enCours, envoyer } = useEnvoi();
  const doux = vert ? "text-encre-douce" : "text-doux";
  return (
    <article
      className={`entre flex flex-col gap-3 rounded-3xl p-5 transition-opacity duration-200 ${enCours ? "opacity-50" : ""} ${
        vert ? "bg-vert text-encre" : surFond ? "bg-fond" : "bg-carte"
      }`}
    >
      <span className={`text-[15px] font-semibold ${doux}`}>{r.quand}</span>
      <span className="flex min-w-0 flex-col gap-0.5">
        <Link href={`/prospects/${r.id}`} className="text-[19px] leading-tight font-semibold break-words hover:underline">
          {r.nom}
        </Link>
        <span className={`text-[15px] ${doux}`}>{r.detail}</span>
      </span>
      {r.note && <span className="line-clamp-3 text-[15px] leading-snug">{r.note}</span>}
      <span className="flex gap-2">
        <Link
          href={`/prospects/${r.id}`}
          aria-label={`Appeler ${r.nom}`}
          className={`b flex min-h-11 flex-1 items-center justify-center rounded-[14px] px-3 text-base font-semibold text-vert ${vert ? "bg-encre" : "bg-actif"}`}
        >
          Appeler
        </Link>
        {r.plusTard && (
          <button
            type="button"
            disabled={enCours}
            aria-label={`Rappeler ${r.nom} ${r.plusTard.jour}`}
            title={r.plusTard.jour}
            onClick={() =>
              envoyer(async () => {
                const f = new FormData();
                f.set("le", r.plusTard!.le);
                const e = await changerDate(r.id, { statut: "vide" }, f);
                return e.statut === "erreur" ? { ok: false, message: e.message } : { ok: true, message: `${r.nom} : ${r.plusTard!.jour}.` };
              })
            }
            className={`b min-h-11 flex-1 cursor-pointer rounded-[14px] border-[1.5px] px-1.5 text-[15px] font-medium whitespace-nowrap ${vert ? "border-encre" : "border-bord"}`}
          >
            Plus tard
          </button>
        )}
      </span>
    </article>
  );
}
