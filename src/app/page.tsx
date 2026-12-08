import { Suspense } from "react";
import { connection } from "next/server";
import { checkSupabase } from "@/lib/supabase-check";

export default function Home() {
  return (
    <main className="flex flex-1 items-center justify-center p-8">
      <div className="w-full max-w-md rounded-2xl border border-neutral-200 p-8 shadow-sm">
        <p className="text-sm font-medium text-neutral-500">Legend Web</p>
        <h1 className="mt-1 text-2xl font-semibold">Prospection</h1>
        <p className="mt-4 text-neutral-600">
          Le site est en construction, étape par étape.
        </p>

        <Suspense fallback={<SupabaseStatus label="Vérification de la base…" />}>
          <SupabaseCheck />
        </Suspense>
      </div>
    </main>
  );
}

// Recalculé à chaque visite, pour que l'état Supabase soit à jour.
async function SupabaseCheck() {
  await connection();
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
