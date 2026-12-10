import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { seDeconnecter } from "@/app/actions";
import { LiensLateraux, LiensMobiles } from "@/components/liens-menu";
import { nombreARappeler, nombreNonLus } from "@/lib/messages";
import { monProfil } from "@/lib/profil";

function Marque() {
  return (
    <Link href="/" className="flex items-center gap-2.5">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/icon.svg" alt="" width={28} height={28} />
      <span className="leading-tight">
        <span className="block font-semibold">Legend Web</span>
        <span className="block text-xs text-neutral-500">Prospection</span>
      </span>
    </Link>
  );
}

// Menu de l'application : à gauche sur ordinateur, en haut sur téléphone.
// (Le décalage du contenu pour laisser la place au menu est dans globals.css.)
export function Entete() {
  return (
    <>
      <aside className="menu-lateral fixed inset-y-0 left-0 z-20 hidden w-60 flex-col border-r border-neutral-200 bg-neutral-50/40 px-3 py-5 md:flex">
        <div className="px-3">
          <Marque />
        </div>
        <div className="mt-8 flex-1 overflow-y-auto">
          <Suspense fallback={<MenuAttente />}>
            <MenuGauche />
          </Suspense>
        </div>
        <div className="border-t border-neutral-200 pt-4">
          <Suspense>
            <Utilisateur />
          </Suspense>
        </div>
      </aside>
      <header className="flex flex-col gap-3 border-b border-neutral-200 px-4 py-3 md:hidden">
        <div className="flex items-center justify-between">
          <Marque />
          <form action={seDeconnecter}>
            <button type="submit" className="text-sm text-neutral-600">
              Se déconnecter
            </button>
          </form>
        </div>
        <Suspense fallback={<div className="h-8" />}>
          <MenuHaut />
        </Suspense>
      </header>
    </>
  );
}

// Pendant le tout premier chargement : des emplacements vides, jamais les liens d'un autre rôle.
function MenuAttente() {
  return (
    <div className="flex flex-col gap-3 px-3" aria-hidden>
      {Array.from({ length: 8 }, (_, i) => (
        <div key={i} className="h-4 w-32 animate-pulse rounded bg-neutral-100" />
      ))}
    </div>
  );
}

// Le rôle (admin ou appelant) décide des liens affichés ; lu à chaque requête.
async function estAdmin() {
  await connection();
  return (await monProfil())?.role === "admin";
}

async function MenuGauche() {
  return <LiensLateraux admin={await estAdmin()} nonLus={await nombreNonLus()} alertes={await nombreARappeler()} />;
}

async function MenuHaut() {
  return <LiensMobiles admin={await estAdmin()} nonLus={await nombreNonLus()} alertes={await nombreARappeler()} />;
}

async function Utilisateur() {
  await connection();
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const email = data?.claims?.email as string | undefined;
  const profil = await monProfil();
  return (
    <div className="mt-2 px-3">
      {profil?.role === "admin" && (
        <Link href="/etat" className="-mx-3 mb-2 block rounded-lg px-3 py-2 text-sm text-neutral-600 hover:bg-neutral-50 hover:text-neutral-900">
          État du système
        </Link>
      )}
      {profil?.role === "appelant" && (
        <p className="mb-2 text-xs text-neutral-500">
          Appelant{profil.zone ? ` · ${profil.zone}` : ""}
        </p>
      )}
      {email && (
        <Link
          href="/mot-de-passe"
          title="Changer mon mot de passe"
          className="block truncate text-xs text-neutral-500 hover:text-neutral-900 hover:underline"
        >
          {email}
        </Link>
      )}
      <form action={seDeconnecter} className="mt-2">
        <button
          type="submit"
          className="w-full rounded-lg border border-neutral-300 px-3 py-1.5 text-sm hover:bg-neutral-50"
        >
          Se déconnecter
        </button>
      </form>
    </div>
  );
}
