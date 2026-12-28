"use client";

import { useState, type InputHTMLAttributes } from "react";

// Un mot de passe que l'on peut afficher pour le relire. Pensé pour la carte verte.
export function ChampMotDePasse({ libelle, ...reste }: { libelle: string } & InputHTMLAttributes<HTMLInputElement>) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="relative">
      <label className="flex flex-col gap-2 text-lg font-semibold">
        {libelle}
        <input type={visible ? "text" : "password"} required className="champ min-h-16! pr-[110px]! text-lg!" {...reste} />
      </label>
      <button
        type="button"
        aria-pressed={visible}
        onClick={() => setVisible(!visible)}
        className="b absolute right-2.5 bottom-2.5 min-h-11 cursor-pointer rounded-xl px-3 text-base font-semibold text-encre"
      >
        {visible ? "Cacher" : "Afficher"}
      </button>
    </div>
  );
}
