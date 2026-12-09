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
      className="rounded-lg border border-neutral-300 px-3 py-1.5 text-sm hover:bg-neutral-50"
    >
      {copie ? "Copié" : libelle}
    </button>
  );
}
