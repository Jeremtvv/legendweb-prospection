import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { estMembreConnecte } from "@/lib/session";
import { FormulaireConnexion } from "./formulaire";

const MESSAGES: Record<string, string> = {
  refuse: "Cette adresse n'a pas accès à l'outil de prospection.",
  lien: "Ce lien de connexion n'est plus valable. Demande-en un nouveau.",
  reveil: "La base de données se réveille. Réessaie dans une ou deux minutes.",
  config: "Le site n'est pas encore relié à Supabase (variables manquantes).",
};

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <main className="flex flex-1 flex-col items-center justify-center p-8">
      <div className="w-full max-w-md rounded-2xl border border-neutral-200 p-8 shadow-sm">
        <p className="text-sm font-medium text-neutral-500">Legend Web</p>
        <h1 className="mt-1 text-2xl font-semibold">Prospection</h1>
        <p className="mt-4 text-neutral-600">
          Connecte-toi avec ton email et ton mot de passe. Tu restes connecté
          des semaines sur ce navigateur.
        </p>
        <Suspense>
          <DejaConnecte searchParams={searchParams} />
        </Suspense>
        <Suspense>
          <MessageErreur searchParams={searchParams} />
        </Suspense>
        <FormulaireConnexion />
        <p className="mt-6 border-t border-neutral-200 pt-5 text-sm text-neutral-600">
          Pas encore de compte ?{" "}
          <Link href="/postuler" className="font-medium text-[#c3e99f] underline-offset-4 hover:underline">
            Postuler pour devenir appelant
          </Link>
        </p>
      </div>
      <Link href="/" className="mt-6 text-sm text-neutral-500 hover:text-neutral-900">
        ← Retour à l&apos;accueil
      </Link>
    </main>
  );
}

// Déjà connecté : pas besoin de se reconnecter, on ouvre le tableau de bord.
// Avec un message d'erreur (base en veille…), on reste ici pour qu'il soit lu.
async function DejaConnecte({ searchParams }: Pick<PageProps<"/login">, "searchParams">) {
  await connection();
  const { erreur } = await searchParams;
  if (!erreur && (await estMembreConnecte())) redirect("/tableau-de-bord");
  return null;
}

async function MessageErreur({
  searchParams,
}: {
  searchParams: PageProps<"/login">["searchParams"];
}) {
  const { erreur } = await searchParams;
  const message = typeof erreur === "string" ? MESSAGES[erreur] : undefined;
  if (!message) return null;
  return (
    <p className="mt-6 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-800">
      {message}
    </p>
  );
}
