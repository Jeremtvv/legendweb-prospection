"use client";

import { creneauOuvert, jourOuvreDans } from "@/lib/creneaux";
import { heureDeParis } from "@/lib/heure";

const RACCOURCIS: [string, number][] = [
  ["Demain", 1],
  ["Dans 2 jours", 2],
  ["Dans une semaine", 5],
];

// Choisir le jour et l'heure du prochain appel : un raccourci, ou la date exacte.
export function ChoixDate({
  nom,
  libelle,
  valeur,
  changer,
}: {
  nom: string;
  libelle: string;
  valeur: string;
  changer: (v: string) => void;
}) {
  const iso = valeur ? heureDeParis(valeur) : null;
  return (
    <div className="flex flex-col gap-3 text-base">
      <label className="flex flex-col gap-1 sm:w-72">
        {libelle}
        <input
          type="datetime-local"
          name={nom}
          required
          value={valeur}
          onChange={(e) => changer(e.target.value)}
          className="champ"
        />
      </label>
      <div className="flex flex-wrap gap-2">
        {RACCOURCIS.map(([texte, n]) => (
          <button
            key={n}
            type="button"
            onClick={() => changer(jourOuvreDans(n))}
            className="b min-h-11 cursor-pointer rounded-[14px] bg-actif px-4 text-clair"
          >
            {texte}, 10 h
          </button>
        ))}
      </div>
      {iso && !creneauOuvert(new Date(iso)) && (
        <p className="text-amber-700">
          Ce moment est hors des horaires d&apos;appel (lundi au vendredi, 10 h-13 h et 14 h-20 h, hors jours fériés).
        </p>
      )}
    </div>
  );
}
