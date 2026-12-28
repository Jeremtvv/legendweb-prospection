import Link from "next/link";
import { Suspense } from "react";
import { Squelette } from "@/components/squelette";
import { connection } from "next/server";
import { chargerExports } from "@/lib/export";
import { telephoneLisible } from "@/lib/fiche";
import { dateCourte, nomPropre } from "@/lib/recherches";
import { createClient } from "@/lib/supabase/server";

export default function ClientsPage() {
  return (
    <div className="flex flex-1 flex-col">
      <main className="page-texte">
        <h1 className="text-2xl font-semibold">Clients</h1>
        <p className="mt-1 text-neutral-600">
          Les entreprises qui ont signé, à saisir dans Legend Web.
        </p>
        <Suspense fallback={<Squelette className="mt-6" />}>
          <Liste />
        </Suspense>
      </main>
    </div>
  );
}

async function Liste() {
  await connection();
  const supabase = await createClient();
  let clients;
  try {
    clients = await chargerExports(supabase);
  } catch (e) {
    return (
      <p className="mt-6 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-800">
        Lecture impossible : {(e as Error).message}
      </p>
    );
  }
  if (!clients.length) {
    return (
      <p className="mt-6 text-neutral-500">
        Pas encore de client. Quand une signature est enregistrée, l&apos;entreprise apparaît ici avec sa fiche
        prête à saisir dans Legend Web.
      </p>
    );
  }
  return (
    <>
      <div className="mt-6 flex flex-wrap gap-3 items-center justify-between">
        <p className="text-sm text-neutral-600">
          {clients.length} client{clients.length > 1 ? "s" : ""}
        </p>
        <a
          href="/clients/export"
          className="rounded-lg bg-neutral-900 px-4 py-2 text-sm font-medium text-white hover:bg-neutral-800"
        >
          Télécharger tous les clients (CSV)
        </a>
      </div>
      <table className="mt-4 w-full text-left text-sm">
        <thead className="border-b border-neutral-200 text-neutral-500">
          <tr>
            <th className="py-2 pr-4 font-normal">Entreprise</th>
            <th className="hidden py-2 pr-4 font-normal sm:table-cell">Ville</th>
            <th className="py-2 pr-4 font-normal">Téléphone</th>
            <th className="py-2 font-normal">Devenu client</th>
          </tr>
        </thead>
        <tbody>
          {clients.map(({ prospect: p, origine }) => (
            <tr key={p.id} className="border-b border-neutral-100">
              <td className="py-2 pr-4">
                <Link href={`/prospects/${p.id}`} className="font-medium hover:underline">
                  {nomPropre(p.nom)}
                </Link>
                <span className="block text-xs text-neutral-500">{p.domaine ?? "Pas de site"}</span>
              </td>
              <td className="hidden py-2 pr-4 sm:table-cell">{nomPropre(p.ville) || "—"}</td>
              <td className="py-2 pr-4 whitespace-nowrap">{telephoneLisible(p.telephone) || "—"}</td>
              <td className="py-2">
                {origine.client
                  ? `${dateCourte(origine.client.cree_le)}${origine.client.auteur_email ? ` · ${origine.client.auteur_email.split("@")[0]}` : ""}`
                  : "—"}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
