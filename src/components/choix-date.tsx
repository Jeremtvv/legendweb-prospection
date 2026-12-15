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
    <div className="flex flex-col gap-2 text-sm">
      <label className="flex flex-col gap-1 sm:w-72">
        {libelle}
        <input
          type="datetime-local"
          name={nom}
          required
          value={valeur}
          onChange={(e) => changer(e.target.value)}
          className="rounded-lg border border-neutral-300 bg-transparent px-3 py-2 outline-none focus:border-neutral-900"
        />
      </label>
      <div className="flex flex-wrap gap-2">
        {RACCOURCIS.map(([texte, n]) => (
          <button
            key={n}
            type="button"
            onClick={() => changer(jourOuvreDans(n))}
            className="rounded-full border border-neutral-300 px-3 py-1 text-neutral-600 hover:bg-neutral-50"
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
