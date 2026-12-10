"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

// Le bouton « ⋯ » d'une ligne, qui ouvre un petit menu d'actions.
// Le menu est placé par rapport à l'écran, pour ne pas être coupé par un tableau qui défile.
export function MenuPoints({ children, titre = "Plus d'actions" }: { children: ReactNode; titre?: string }) {
  const [pos, setPos] = useState<{ top: number; right: number } | null>(null);
  const bouton = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!pos) return;
    const fermer = () => setPos(null);
    const dehors = (e: MouseEvent) => {
      const cible = e.target as Node;
      if (!menu.current?.contains(cible) && !bouton.current?.contains(cible)) fermer();
    };
    const echap = (e: KeyboardEvent) => e.key === "Escape" && fermer();
    document.addEventListener("mousedown", dehors);
    document.addEventListener("keydown", echap);
    window.addEventListener("scroll", fermer, true);
    window.addEventListener("resize", fermer);
    return () => {
      document.removeEventListener("mousedown", dehors);
      document.removeEventListener("keydown", echap);
      window.removeEventListener("scroll", fermer, true);
      window.removeEventListener("resize", fermer);
    };
  }, [pos]);

  function basculer() {
    if (pos) return setPos(null);
    const r = bouton.current!.getBoundingClientRect();
    setPos({ top: r.bottom + 4, right: window.innerWidth - r.right });
  }

  return (
    <>
      <button
        ref={bouton}
        type="button"
        onClick={basculer}
        aria-expanded={!!pos}
        aria-label={titre}
        title={titre}
        className="rounded-lg px-2 py-1 text-lg leading-none text-neutral-500 hover:bg-neutral-100 hover:text-neutral-900"
      >
        ⋯
      </button>
      {pos && (
        <div
          ref={menu}
          style={{ top: pos.top, right: pos.right }}
          className="fixed z-50 w-64 rounded-xl border text-left border-neutral-200 bg-[var(--background)] p-1.5 text-sm shadow-xl"
          // Un clic sur une action referme le menu (le formulaire part quand même).
          onClick={(e) => (e.target as HTMLElement).closest("button[type=submit], a") && setTimeout(() => setPos(null), 0)}
        >
          {children}
        </div>
      )}
    </>
  );
}

// Une ligne du menu : un bouton qui envoie un petit formulaire.
export const STYLE_ACTION = "block w-full rounded-lg px-3 py-2 text-left hover:bg-neutral-100";
