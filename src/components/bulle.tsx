import Link from "next/link";

// Petite bulle vers la conversation d'un prospect, avec le nombre de messages et de non lus.
export function Bulle({ prospectId, total, nonLus }: { prospectId: string; total: number; nonLus: number }) {
  return (
    <Link
      href={`/prospects/${prospectId}#conversation`}
      title="Conversation sur ce prospect"
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs hover:bg-neutral-50 ${
        nonLus > 0 ? "border-emerald-500 font-medium text-emerald-700" : "border-neutral-300 text-neutral-600"
      }`}
    >
      <svg aria-hidden viewBox="0 0 20 20" className="h-3.5 w-3.5 fill-current">
        <path d="M3 4.5A2.5 2.5 0 0 1 5.5 2h9A2.5 2.5 0 0 1 17 4.5v6A2.5 2.5 0 0 1 14.5 13H9l-4 4v-4h0.5A2.5 2.5 0 0 1 3 10.5z" />
      </svg>
      {nonLus > 0 ? `${nonLus} non lu${nonLus > 1 ? "s" : ""}` : total > 0 ? total : "Écrire"}
    </Link>
  );
}
