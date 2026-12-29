import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { Squelette } from "@/components/squelette";
import { guidesPour } from "@/lib/guides";
import { monProfil } from "@/lib/profil";

export default function GuidesPage() {
  return (
    <div className="flex flex-1 flex-col">
      <main className="page-texte max-w-[960px]">
        <h1 className="text-2xl font-semibold">Guides</h1>
        <p className="mt-1 text-neutral-600">
          Tout ce qu&apos;il faut savoir pour bien appeler. À lire avant ton premier appel.
        </p>
        <Suspense fallback={<Squelette className="mt-8" />}>
          <Liste />
        </Suspense>
      </main>
    </div>
  );
}

async function Liste() {
  await connection();
  const guides = guidesPour((await monProfil())?.role);
  return (
    <ul className="mt-8 grid gap-4 sm:grid-cols-2">
      {guides.map((g) => (
        <li key={g.slug}>
          <Link href={`/guides/${g.slug}`} className="block h-full rounded-2xl border border-neutral-200 p-5 hover:bg-neutral-50">
            <p className="font-semibold">{g.titre}</p>
            <p className="mt-2 text-sm text-neutral-600">{g.resume}</p>
            <p className="mt-3 text-xs text-neutral-500">{g.minutes} min de lecture</p>
          </Link>
        </li>
      ))}
    </ul>
  );
}
