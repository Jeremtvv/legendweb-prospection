import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { estMembreConnecte } from "@/lib/session";
import { Connexion } from "./formulaire";

const MESSAGES: Record<string, string> = {
  refuse: "Ce compte n'a pas accès à l'outil de prospection. Si tu fais partie de l'équipe, reçois un lien par email.",
  lien: "Ce lien de connexion n'est plus valable. Demande-en un nouveau.",
  reveil: "La base de données se réveille. Réessaie dans une ou deux minutes.",
  config: "Le site n'est pas encore relié à Supabase (variables manquantes).",
};

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <main className="flex flex-1 flex-col">
      <Suspense>
        <DejaConnecte searchParams={searchParams} />
      </Suspense>
      <Connexion
        message={
          <Suspense>
            <MessageErreur searchParams={searchParams} />
          </Suspense>
        }
        bas={
          <p className="text-[17px] text-doux">
            Pas encore de compte ?{" "}
            <Link href="/postuler" className="inline-flex min-h-11 items-center font-semibold text-vert">
              Deviens appelant
            </Link>
          </p>
        }
      />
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

async function MessageErreur({ searchParams }: Pick<PageProps<"/login">, "searchParams">) {
  const { erreur } = await searchParams;
  const message = typeof erreur === "string" ? MESSAGES[erreur] : undefined;
  if (!message) return null;
  return (
    <p role="alert" className="mb-5 rounded-2xl bg-danger-fond px-5 py-4 text-[17px] text-danger">
      {message}
    </p>
  );
}
