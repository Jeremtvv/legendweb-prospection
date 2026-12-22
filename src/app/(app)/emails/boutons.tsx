"use client";

import { useFormStatus } from "react-dom";

const PLEIN = "rounded-lg bg-emerald-700 px-3 py-2 text-sm font-medium text-white hover:bg-emerald-800 disabled:opacity-50";
const BORD = "rounded-lg border border-neutral-300 px-3 py-2 text-sm hover:bg-neutral-50 disabled:opacity-50";

// Un bouton de formulaire, bloqué pendant l'envoi (pas de double clic), avec une question au besoin.
export function Bouton({
  action,
  question,
  plein = false,
  inactif = false,
  children,
}: {
  action?: (f: FormData) => Promise<void>;
  question?: string;
  plein?: boolean;
  inactif?: boolean;
  children: React.ReactNode;
}) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      formAction={action}
      disabled={pending || inactif}
      onClick={(e) => {
        if (question && !window.confirm(question)) e.preventDefault();
      }}
      className={plein ? PLEIN : BORD}
    >
      {children}
    </button>
  );
}
