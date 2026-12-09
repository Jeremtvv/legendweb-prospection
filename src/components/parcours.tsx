import { ETAPES, type Relais } from "@/lib/relais";

// Les étapes du prospect, de l'appel à la signature.
export function Parcours({ etape }: { etape: Relais["etape"] }) {
  if (etape === "perdu") {
    return <span className="rounded-full bg-neutral-100 px-3 py-1 text-sm text-neutral-600">Perdu</span>;
  }
  const rang = ETAPES.findIndex((e) => e.cle === etape);
  return (
    <ol className="flex flex-wrap items-center gap-1 text-xs">
      {ETAPES.map((e, i) => (
        <li key={e.cle} className="flex items-center gap-1">
          <span
            className={`rounded-full px-2.5 py-1 ${
              i < rang
                ? "bg-emerald-100 text-emerald-800"
                : i === rang
                  ? "bg-emerald-700 font-medium text-white"
                  : "bg-neutral-100 text-neutral-500"
            }`}
          >
            {e.libelle}
          </span>
          {i < ETAPES.length - 1 && <span className="text-neutral-400">→</span>}
        </li>
      ))}
    </ol>
  );
}
