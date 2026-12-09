import { Suspense } from "react";
import { FormulaireConnexion } from "./formulaire";

const MESSAGES: Record<string, string> = {
  refuse: "Cette adresse n'a pas accès à l'outil de prospection.",
  lien: "Ce lien de connexion n'est plus valable. Demande-en un nouveau.",
  config: "Le site n'est pas encore relié à Supabase (variables manquantes).",
};

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <main className="flex flex-1 items-center justify-center p-8">
      <div className="w-full max-w-md rounded-2xl border border-neutral-200 p-8 shadow-sm">
        <p className="text-sm font-medium text-neutral-500">Legend Web</p>
        <h1 className="mt-1 text-2xl font-semibold">Prospection</h1>
        <p className="mt-4 text-neutral-600">
          Connecte-toi avec ton email et ton mot de passe. Tu restes connecté
          des semaines sur ce navigateur.
        </p>
        <Suspense>
          <MessageErreur searchParams={searchParams} />
        </Suspense>
        <FormulaireConnexion />
      </div>
    </main>
  );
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
