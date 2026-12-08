import { Suspense } from "react";
import { checkSupabase } from "@/lib/supabase-check";
import { createClient } from "@/lib/supabase/server";
import { seDeconnecter } from "./actions";

export default function Home() {
  return (
    <div className="flex flex-1 flex-col">
      <header className="flex items-center justify-between border-b border-neutral-200 px-6 py-4">
        <p className="font-semibold">
          Legend Web <span className="font-normal text-neutral-500">· Prospection</span>
        </p>
        <Suspense>
          <Utilisateur />
        </Suspense>
      </header>

      <main className="flex flex-1 items-center justify-center p-8">
        <div className="w-full max-w-md rounded-2xl border border-neutral-200 p-8 shadow-sm">
          <h1 className="text-2xl font-semibold">Accueil</h1>
          <p className="mt-4 text-neutral-600">
            Tu es connecté. Les recherches et les prospects arriveront ici
            dans les prochaines étapes.
          </p>
          <Suspense fallback={<SupabaseStatus label="Vérification de la base…" />}>
            <SupabaseCheck />
          </Suspense>
        </div>
      </main>
    </div>
  );
}

async function Utilisateur() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const email = data?.claims?.email as string | undefined;
  return (
    <div className="flex items-center gap-4 text-sm">
      {email && <span className="text-neutral-600">{email}</span>}
      <form action={seDeconnecter}>
        <button
          type="submit"
          className="rounded-lg border border-neutral-300 px-3 py-1.5 hover:bg-neutral-50"
        >
          Se déconnecter
        </button>
      </form>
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
