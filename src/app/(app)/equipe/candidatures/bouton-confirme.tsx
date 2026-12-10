"use client";

import type { ReactNode } from "react";
import { STYLE_ACTION } from "@/components/menu-points";

// Un bouton d'envoi qui demande confirmation avant d'agir.
export function BoutonConfirme({ question, children, danger = false }: { question: string; children: ReactNode; danger?: boolean }) {
  return (
    <button
      type="submit"
      onClick={(e) => {
        if (!window.confirm(question)) e.preventDefault();
      }}
      className={`${STYLE_ACTION} ${danger ? "text-red-700" : ""}`}
    >
      {children}
    </button>
  );
}
