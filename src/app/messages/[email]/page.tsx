import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { connection } from "next/server";
import { Entete } from "@/components/entete";
import { Fil } from "@/components/fil";
import { monProfil } from "@/lib/profil";
import { createClient } from "@/lib/supabase/server";

// Côté admins : la conversation avec un appelant.
export default function ConversationPage(props: PageProps<"/messages/[email]">) {
  return (
    <div className="flex flex-1 flex-col">
      <Entete />
      <main className="mx-auto w-full max-w-3xl flex-1 p-6 md:p-10">
        <Link href="/messages" className="text-sm text-neutral-600 hover:text-neutral-900">
          ← Toutes les conversations
        </Link>
        <Suspense fallback={<p className="mt-6 text-neutral-500">Chargement…</p>}>
          <Contenu params={props.params} />
        </Suspense>
      </main>
    </div>
  );
}

async function Contenu({ params }: Pick<PageProps<"/messages/[email]">, "params">) {
  await connection();
  if ((await monProfil())?.role !== "admin") redirect("/messages");
  const email = decodeURIComponent((await params).email).toLowerCase();
  const supabase = await createClient();
  const { data: m } = await supabase.from("equipe").select("nom").eq("email", email).maybeSingle();
  return (
    <>
      <h1 className="mt-4 text-2xl font-semibold">{m?.nom ?? email}</h1>
      <p className="mt-1 text-sm text-neutral-600">Messages hors prospect. Ceux sur un prospect sont sur sa fiche.</p>
      <div className="mt-6">
        <Fil appelant={email} admin />
      </div>
    </>
  );
}
