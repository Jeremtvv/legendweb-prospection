import Link from "next/link";
import { Entete } from "@/components/entete";
import { GUIDES } from "@/lib/guides";

export default function GuidesPage() {
  return (
    <div className="flex flex-1 flex-col">
      <Entete />
      <main className="mx-auto w-full max-w-4xl flex-1 p-6 md:p-10">
        <h1 className="text-2xl font-semibold">Guides</h1>
        <p className="mt-1 text-neutral-600">
          Tout ce qu&apos;il faut savoir pour bien appeler et bien gérer ton activité. À lire avant ton premier appel.
        </p>
        <ul className="mt-8 grid gap-4 sm:grid-cols-2">
          {GUIDES.map((g) => (
            <li key={g.slug}>
              <Link
                href={`/guides/${g.slug}`}
                className="block h-full rounded-2xl border border-neutral-200 p-5 hover:bg-neutral-50"
              >
                <p className="font-semibold">{g.titre}</p>
                <p className="mt-2 text-sm text-neutral-600">{g.resume}</p>
                <p className="mt-3 text-xs text-neutral-500">{g.minutes} min de lecture</p>
              </Link>
            </li>
          ))}
        </ul>
      </main>
    </div>
  );
}
