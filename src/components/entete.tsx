import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { seDeconnecter } from "@/app/actions";

export function Entete() {
  return (
    <header className="flex items-center justify-between border-b border-neutral-200 px-6 py-4">
      <nav className="flex items-center gap-6">
        <Link href="/" className="font-semibold">
          Legend Web <span className="font-normal text-neutral-500">· Prospection</span>
        </Link>
        <Link href="/recherches" className="text-sm text-neutral-600 hover:text-neutral-900">
          Recherches
        </Link>
        <Link href="/prospects" className="text-sm text-neutral-600 hover:text-neutral-900">
          Prospects
        </Link>
        <Link href="/appels" className="text-sm text-neutral-600 hover:text-neutral-900">
          Appels du jour
        </Link>
        <Link href="/clients" className="text-sm text-neutral-600 hover:text-neutral-900">
          Clients
        </Link>
        <Link href="/etat" className="text-sm text-neutral-600 hover:text-neutral-900">
          État
        </Link>
      </nav>
      <Suspense>
        <Utilisateur />
      </Suspense>
    </header>
  );
}

async function Utilisateur() {
  // Lu à chaque requête (la session dépend des cookies), jamais au moment du prérendu.
  await connection();
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const email = data?.claims?.email as string | undefined;
  return (
    <div className="flex items-center gap-4 text-sm">
      {email && (
        <Link href="/mot-de-passe" title="Changer mon mot de passe" className="text-neutral-600 hover:underline">
          {email}
        </Link>
      )}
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
