import { avecPrix, lirePrix } from "@/lib/offres";
import { OBJECTIONS } from "@/lib/guide-appel";

// Les réponses du guide, à portée de clic pendant l'appel, même quand le pitch n'est pas prêt.
export async function Objections() {
  const prix = await lirePrix();
  return (
    <ul className="flex flex-col divide-y divide-neutral-200 rounded-xl border border-neutral-200 text-sm">
      {OBJECTIONS.map(({ q, r }) => (
        <li key={q}>
          <details>
            <summary className="cursor-pointer px-4 py-2.5 hover:bg-neutral-50">{q}</summary>
            <p className="px-4 pb-3 text-neutral-700">{avecPrix(r, prix)}</p>
          </details>
        </li>
      ))}
    </ul>
  );
}
