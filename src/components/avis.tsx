"use client";

import { useEffect, useRef, useState, useTransition, type ReactNode } from "react";
import { Icone } from "@/components/icones";
import type { Retour } from "@/lib/montants";

const EVENEMENT = "avis";
const montrerAvis = (r: Retour) => window.dispatchEvent(new CustomEvent<Retour>(EVENEMENT, { detail: r }));

// La notification en bas de l'écran. À poser une fois dans la page : elle reste affichée même si la
// ligne qui l'a demandée vient d'être supprimée. Une erreur reste jusqu'à ce qu'on la ferme.
export function Avis() {
  const [avis, setAvis] = useState<(Retour & { n: number }) | null>(null);
  useEffect(() => {
    let n = 0;
    const recevoir = (e: Event) => setAvis({ ...(e as CustomEvent<Retour>).detail, n: ++n });
    window.addEventListener(EVENEMENT, recevoir);
    return () => window.removeEventListener(EVENEMENT, recevoir);
  }, []);
  useEffect(() => {
    if (!avis?.ok) return;
    const t = setTimeout(() => setAvis(null), 6000);
    return () => clearTimeout(t);
  }, [avis]);
  return (
    <div role="status" aria-live="polite" className="avis fixed inset-x-4 bottom-6 z-50 flex justify-center">
      {avis && (
        <div
          key={avis.n}
          className={`entre flex max-w-lg items-center gap-3 rounded-[20px] px-5 py-4 text-base font-medium shadow-[0_0_0_8px_var(--background)] ${
            avis.ok ? "bg-vert text-encre" : "bg-danger-fond text-danger"
          }`}
        >
          <Icone nom={avis.ok ? "coche" : "croix"} />
          <span>{avis.message}</span>
          <button type="button" onClick={() => setAvis(null)} aria-label="Fermer" className="b ml-1 flex size-11 shrink-0 cursor-pointer items-center justify-center">
            <Icone nom="croix" taille={18} />
          </button>
        </div>
      )}
    </div>
  );
}

// Lance une action du serveur, une seule à la fois, et montre toujours ce qu'elle a donné.
export function useEnvoi() {
  const [enCours, demarrer] = useTransition();
  const occupe = useRef(false);
  function envoyer(action: () => Promise<Retour>, apres?: () => void) {
    if (occupe.current) return;
    occupe.current = true;
    demarrer(async () => {
      try {
        const r = await action();
        montrerAvis(r);
        if (r.ok) apres?.();
      } catch {
        montrerAvis({ ok: false, message: "Le site n'a pas répondu. Recharge la page pour voir ce qui est enregistré." });
      } finally {
        occupe.current = false;
      }
    });
  }
  return { enCours, envoyer };
}

// La fenêtre « Es-tu sûr ? ».
export function Confirmation({
  titre,
  oui,
  danger,
  bloque,
  children,
  surOui,
  surNon,
}: {
  titre: string;
  oui: string;
  danger?: boolean;
  bloque?: boolean; // « oui » reste éteint tant que la confirmation n'est pas complète
  children?: ReactNode;
  surOui: () => void;
  surNon: () => void;
}) {
  const fenetre = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = fenetre.current;
    d?.showModal();
    return () => d?.close();
  }, []);
  return (
    <dialog
      ref={fenetre}
      onCancel={(e) => {
        e.preventDefault();
        surNon();
      }}
      aria-label={titre}
      className="entre m-auto w-[min(32rem,calc(100vw-2rem))] rounded-[28px] bg-carte p-7 text-left text-base whitespace-normal text-clair backdrop:bg-[rgb(0_0_0/0.7)]"
    >
      <p className="font-titre text-2xl leading-tight font-semibold">{titre}</p>
      <div className="mt-3 flex flex-col gap-2 text-doux">{children}</div>
      <div className="mt-6 flex flex-wrap justify-end gap-2">
        <button type="button" onClick={surNon} className="bouton-2">
          Annuler
        </button>
        <button
          type="button"
          onClick={surOui}
          disabled={bloque}
          className={`bouton ${danger ? "bg-danger! hover:bg-[#ffc4b9]!" : ""}`}
        >
          {oui}
        </button>
      </div>
    </dialog>
  );
}

// Un bouton qui demande confirmation, puis lance l'action.
export function BoutonConfirme({
  action,
  libelle,
  titre,
  oui,
  danger,
  className,
  children,
}: {
  action: () => Promise<Retour>;
  libelle: string;
  titre: string;
  oui: string;
  danger?: boolean;
  className?: string;
  children?: ReactNode;
}) {
  const [demande, setDemande] = useState(false);
  const { enCours, envoyer } = useEnvoi();
  return (
    <>
      <button type="button" disabled={enCours} onClick={() => setDemande(true)} className={`${className} disabled:opacity-50`}>
        {enCours ? "Un instant…" : libelle}
      </button>
      {demande && (
        <Confirmation
          titre={titre}
          oui={oui}
          danger={danger}
          surNon={() => setDemande(false)}
          surOui={() => {
            setDemande(false);
            envoyer(action);
          }}
        >
          {children}
        </Confirmation>
      )}
    </>
  );
}
