import Link from "next/link";
import { Suspense } from "react";
import { Squelette } from "@/components/squelette";
import { connection } from "next/server";
import { Fil } from "@/components/fil";
import { monProfil } from "@/lib/profil";
import { dateCourte, nomPropre } from "@/lib/recherches";
import { createClient } from "@/lib/supabase/server";

export default function MessagesPage() {
  return (
    <div className="flex flex-1 flex-col">
      <main className="page-texte max-w-[860px]">
        <h1 className="text-2xl font-semibold">Messages</h1>
        <p className="mt-1 text-neutral-600">
          Une conversation par prospect, sur sa fiche. Pas besoin de réponse immédiate : chacun répond quand il peut.
        </p>
        <Suspense fallback={<Squelette className="mt-6" />}>
          <Contenu />
        </Suspense>
      </main>
    </div>
  );
}

type Ligne = {
  appelant_email: string;
  prospect_id: string | null;
  de_admin: boolean;
  lu_le: string | null;
  texte: string;
  cree_le: string;
  prospects: { nom: string | null } | null;
};

async function Contenu() {
  await connection();
  const profil = await monProfil();
  if (!profil) return null;
  const admin = profil.role === "admin";
  const supabase = await createClient();
  const [{ data }, { data: equipe }] = await Promise.all([
    supabase
      .from("messages")
      .select("appelant_email, prospect_id, de_admin, lu_le, texte, cree_le, prospects(nom)")
      .order("cree_le", { ascending: false }),
    supabase.from("equipe").select("email, nom, role"),
  ]);
  const messages = (data ?? []) as unknown as Ligne[];
  const noms = new Map((equipe ?? []).map((m) => [m.email.toLowerCase(), m.nom as string]));

  // Une ligne par prospect (la plus récente d'abord), les non lus en tête.
  const fils = new Map<string, { dernier: Ligne; nonLus: number }>();
  for (const m of messages.filter((x) => x.prospect_id)) {
    const f = fils.get(m.prospect_id!) ?? { dernier: m, nonLus: 0 };
    if (!m.lu_le && m.de_admin !== admin) f.nonLus++;
    fils.set(m.prospect_id!, f);
  }
  const liste = [...fils.entries()].sort((a, b) => b[1].nonLus - a[1].nonLus || b[1].dernier.cree_le.localeCompare(a[1].dernier.cree_le));

  const general = (email: string) => {
    const siens = messages.filter((m) => !m.prospect_id && m.appelant_email.toLowerCase() === email.toLowerCase());
    return { dernier: siens[0], nonLus: siens.filter((m) => !m.lu_le && m.de_admin !== admin).length };
  };
  // Un appelant devenu responsable garde sa conversation.
  const appelants = (equipe ?? []).filter((m) => m.role !== "admin" || general(m.email).dernier);

  return (
    <>
      <h2 className="mt-8 font-semibold">Par prospect</h2>
      {liste.length === 0 ? (
        <p className="mt-2 text-sm text-neutral-500">
          Pas encore de conversation. Elles se lancent depuis la fiche d&apos;un prospect (bloc « Conversation »).
        </p>
      ) : (
        <ul className="mt-3 divide-y divide-neutral-200 rounded-2xl border border-neutral-200">
          {liste.map(([id, f]) => (
            <li key={id}>
              <Link href={`/prospects/${id}#conversation`} className="flex items-center justify-between gap-4 px-5 py-4 hover:bg-neutral-50">
                <span className="min-w-0">
                  <span className="block font-medium">
                    {nomPropre(f.dernier.prospects?.nom) || "Prospect"}
                    {admin && (
                      <span className="font-normal text-neutral-500">
                        {" "}· {noms.get(f.dernier.appelant_email.toLowerCase()) ?? f.dernier.appelant_email}
                      </span>
                    )}
                  </span>
                  <span className="block truncate text-sm text-neutral-500">
                    {f.dernier.texte.slice(0, 90)} · {dateCourte(f.dernier.cree_le)}
                  </span>
                </span>
                {f.nonLus > 0 && <Pastille n={f.nonLus} />}
              </Link>
            </li>
          ))}
        </ul>
      )}

      <h2 className="mt-10 font-semibold">Hors prospect</h2>
      {admin ? (
        appelants.length === 0 ? (
          <p className="mt-2 text-sm text-neutral-500">Personne dans l&apos;équipe pour l&apos;instant.</p>
        ) : (
          <ul className="mt-3 divide-y divide-neutral-200 rounded-2xl border border-neutral-200">
            {appelants.map((a) => {
              const g = general(a.email);
              return (
                <li key={a.email}>
                  <Link href={`/messages/${encodeURIComponent(a.email)}`} className="flex items-center justify-between gap-4 px-5 py-3 hover:bg-neutral-50">
                    <span className="min-w-0">
                      <span className="block font-medium">{a.nom}</span>
                      <span className="block truncate text-sm text-neutral-500">
                        {g.dernier ? g.dernier.texte.slice(0, 90) : "Aucun message"}
                      </span>
                    </span>
                    {g.nonLus > 0 && <Pastille n={g.nonLus} />}
                  </Link>
                </li>
              );
            })}
          </ul>
        )
      ) : (
        <div className="mt-3 rounded-2xl border border-neutral-200 p-5">
          <Fil appelant={profil.email} admin={false} />
        </div>
      )}
    </>
  );
}

function Pastille({ n }: { n: number }) {
  return (
    <span className="shrink-0 rounded-full bg-emerald-700 px-2.5 py-0.5 text-xs font-medium text-white">
      {n} non lu{n > 1 ? "s" : ""}
    </span>
  );
}
