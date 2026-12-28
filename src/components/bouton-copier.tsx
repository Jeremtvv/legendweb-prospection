"use client";

import { useState } from "react";

export function BoutonCopier({ texte, libelle = "Copier" }: { texte: string; libelle?: string }) {
  const [copie, setCopie] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        await navigator.clipboard.writeText(texte);
        setCopie(true);
        setTimeout(() => setCopie(false), 2000);
      }}
      className="bouton-2 min-h-11! px-4!"
    >
      {copie ? "Copié" : libelle}
    </button>
  );
}
