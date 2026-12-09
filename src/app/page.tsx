import Link from "next/link";
import { Suspense } from "react";
import { Entete } from "@/components/entete";
import { checkSupabase } from "@/lib/supabase-check";

export default function Home() {
  return (
    <div className="flex flex-1 flex-col">
      <Entete />
      <main className="flex flex-1 items-center justify-center p-8">
        <div className="w-full max-w-md rounded-2xl border border-neutral-200 p-8 shadow-sm">
          <h1 className="text-2xl font-semibold">Accueil</h1>
          <p className="mt-4 text-neutral-600">
            Tu es connecté. Lance une recherche, puis retrouve toutes les entreprises trouvées dans
            la liste des prospects.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              href="/recherches"
              className="inline-block rounded-lg bg-neutral-900 px-4 py-2 font-medium text-white"
            >
              Nouvelle recherche
            </Link>
            <Link
              href="/appels"
              className="inline-block rounded-lg bg-emerald-700 px-4 py-2 font-medium text-white hover:bg-emerald-800"
            >
              Appels du jour
            </Link>
            <Link
              href="/prospects"
              className="inline-block rounded-lg border border-neutral-300 px-4 py-2 font-medium hover:bg-neutral-50"
            >
              Prospects
            </Link>
          </div>
          <Suspense fallback={<SupabaseStatus label="Vérification de la base…" />}>
            <SupabaseCheck />
          </Suspense>
        </div>
      </main>
    </div>
  );
}

async function SupabaseCheck() {
  const supabase = await checkSupabase();
  return (
    <SupabaseStatus
      ok={supabase.ok}
      label={
        supabase.ok
          ? "Base de données Supabase : connectée"
          : `Base de données Supabase : non connectée. ${supabase.reason}`
      }
    />
  );
}

function SupabaseStatus({ ok, label }: { ok?: boolean; label: string }) {
  const color =
    ok === undefined ? "bg-neutral-300" : ok ? "bg-green-500" : "bg-red-500";
  return (
    <div className="mt-6 flex items-center gap-3 rounded-lg bg-neutral-50 px-4 py-3">
      <span className={`h-3 w-3 shrink-0 rounded-full ${color}`} />
      <span className="text-sm">{label}</span>
    </div>
  );
}
