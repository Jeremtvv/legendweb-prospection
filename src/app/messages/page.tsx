import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { Entete } from "@/components/entete";
import { Fil } from "@/components/fil";
import { monProfil } from "@/lib/profil";
import { dateCourte } from "@/lib/recherches";
import { createClient } from "@/lib/supabase/server";

export default function MessagesPage(props: PageProps<"/messages">) {
  return (
    <div className="flex flex-1 flex-col">
      <Entete />
      <main className="mx-auto w-full max-w-3xl flex-1 p-6 md:p-10">
        <h1 className="text-2xl font-semibold">Messages</h1>
        <Suspense fallback={<p className="mt-6 text-neutral-500">Chargement…</p>}>
          <Contenu searchParams={props.searchParams} />
        </Suspense>
      </main>
    </div>
  );
}

async function Contenu({ searchParams }: Pick<PageProps<"/messages">, "searchParams">) {
  await connection();
  const profil = await monProfil();
  if (!profil) return null;
  const prospect = String((await searchParams).prospect ?? "") || undefined;
  if (profil.role !== "admin") {
    return (
      <>
        <p className="mt-1 text-neutral-600">
          Ta conversation avec Jerem et Kylian. Pas besoin de réponse immédiate : chacun répond quand il peut.
        </p>
        <Fil appelant={profil.email} admin={false} prospect={prospect} />
      </>
    );
  }

  // Admins : une conversation par appelant, les non lus en premier.
  const supabase = await createClient();
  const [{ data: appelants }, { data: messages }] = await Promise.all([
    supabase.from("equipe").select("email, nom").eq("role", "appelant").order("nom"),
    supabase.from("messages").select("appelant_email, de_admin, lu_le, texte, cree_le").order("cree_le", { ascending: false }),
  ]);
  const fils = (appelants ?? []).map((a) => {
    const siens = (messages ?? []).filter((m) => m.appelant_email.toLowerCase() === a.email.toLowerCase());
    return { ...a, dernier: siens[0], nonLus: siens.filter((m) => !m.de_admin && !m.lu_le).length };
  });
  fils.sort((a, b) => b.nonLus - a.nonLus || (b.dernier?.cree_le ?? "").localeCompare(a.dernier?.cree_le ?? ""));

  return (
    <>
      <p className="mt-1 text-neutral-600">Une conversation par appelant. Ils répondent quand ils peuvent.</p>
      {fils.length === 0 ? (
        <p className="mt-6 text-sm text-neutral-500">Pas encore d&apos;appelant. Ajoute-les dans la page Équipe.</p>
      ) : (
        <ul className="mt-6 divide-y divide-neutral-200 rounded-2xl border border-neutral-200">
          {fils.map((f) => (
            <li key={f.email}>
              <Link href={`/messages/${encodeURIComponent(f.email)}`} className="flex items-center justify-between gap-4 px-5 py-4 hover:bg-neutral-50">
                <span className="min-w-0">
                  <span className="block font-medium">{f.nom}</span>
                  <span className="block truncate text-sm text-neutral-500">
                    {f.dernier ? `${f.dernier.texte.slice(0, 90)} · ${dateCourte(f.dernier.cree_le)}` : "Aucun message"}
                  </span>
                </span>
                {f.nonLus > 0 && (
                  <span className="shrink-0 rounded-full bg-emerald-700 px-2.5 py-0.5 text-xs font-medium text-white">
                    {f.nonLus} non lu{f.nonLus > 1 ? "s" : ""}
                  </span>
                )}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
