"use client";

import { useFormStatus } from "react-dom";

const PLEIN = "bouton min-h-[60px]! px-7! text-lg!";
const BORD = "bouton-2 min-h-[60px]!";

// Un bouton de formulaire, bloqué pendant l'envoi (pas de double clic), avec une question au besoin.
export function Bouton({
  action,
  question,
  plein = false,
  inactif = false,
  discret = false,
  children,
}: {
  action?: (f: FormData) => Promise<void>;
  question?: string;
  plein?: boolean;
  inactif?: boolean;
  discret?: boolean;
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
      className={plein ? PLEIN : discret ? "bouton-lien text-danger!" : BORD}
    >
      {children}
    </button>
  );
}
