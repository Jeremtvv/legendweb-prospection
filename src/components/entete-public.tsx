import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { Entete } from "@/components/entete";
import { Marque } from "@/components/liens-menu";
import { estMembreConnecte } from "@/lib/session";

export const BOUTON_PRINCIPAL =
  "inline-flex items-center justify-center rounded-xl bg-[#c3e99f] px-5 py-2.5 font-medium text-[#07130e] transition hover:bg-[#d5f3b9]";
export const BOUTON_SECONDAIRE =
  "inline-flex items-center justify-center rounded-xl border border-neutral-300 px-5 py-2.5 font-medium text-neutral-800 transition hover:border-neutral-500 hover:text-neutral-950";

// La barre des pages publiques : un membre connecté retrouve le menu de l'outil,
// un visiteur voit « Se connecter » et « Postuler ».
export function EnteteAccueil() {
  return (
    <Suspense fallback={<BarreAttente />}>
      <Choix />
    </Suspense>
  );
}

async function Choix() {
  await connection();
  return (await estMembreConnecte()) ? <Entete /> : <BarreVisiteur />;
}

// Pendant le tout premier chargement : la barre et le logo, sans les liens.
function BarreAttente() {
  return (
    <header className="sticky top-0 z-30 border-b border-neutral-200 bg-[var(--background)]/90 backdrop-blur">
      <div className="mx-auto flex h-20 w-full max-w-7xl items-center px-4 md:px-8">
        <Marque />
      </div>
    </header>
  );
}

function BarreVisiteur({ postuler = true }: { postuler?: boolean }) {
  return (
    <header className="sticky top-0 z-30 border-b border-neutral-200 bg-[var(--background)]/90 backdrop-blur">
      <div className="mx-auto flex h-20 w-full max-w-7xl items-center justify-between gap-2 px-4 md:gap-4 md:px-8">
        <Marque />
        <nav className="flex items-center gap-2 md:gap-3">
          <Link href="/login" className="rounded-lg py-2 text-sm whitespace-nowrap text-neutral-600 hover:text-neutral-900 md:px-4 md:text-base">
            Se connecter
          </Link>
          {postuler && (
            <Link href="/postuler" className={`${BOUTON_PRINCIPAL} px-3! py-2 text-sm md:px-4! md:text-base`}>
              Postuler
            </Link>
          )}
        </nav>
      </div>
    </header>
  );
}

// Les boutons d'appel à l'action : postuler (visiteur) ou ouvrir l'outil (membre).
export function BoutonsAction({ centre = false }: { centre?: boolean }) {
  return (
    <Suspense fallback={<BoutonsVisiteur centre={centre} />}>
      <ChoixBoutons centre={centre} />
    </Suspense>
  );
}

async function ChoixBoutons({ centre }: { centre: boolean }) {
  await connection();
  if (!(await estMembreConnecte())) return <BoutonsVisiteur centre={centre} />;
  return (
    <div className={`flex flex-wrap gap-3 ${centre ? "justify-center" : ""}`}>
      <Link href="/tableau-de-bord" className={BOUTON_PRINCIPAL}>
        Ouvrir mon tableau de bord
      </Link>
      <Link href="/appels" className={BOUTON_SECONDAIRE}>
        Mes appels du jour
      </Link>
    </div>
  );
}

function BoutonsVisiteur({ centre }: { centre: boolean }) {
  return (
    <div className={`flex flex-wrap gap-3 ${centre ? "justify-center" : ""}`}>
      <Link href="/postuler" className={BOUTON_PRINCIPAL}>
        Postuler
      </Link>
      <Link href="/login" className={BOUTON_SECONDAIRE}>
        J&apos;ai déjà un compte
      </Link>
    </div>
  );
}

// En bas de page : un membre connecté va à son tableau de bord, un visiteur peut postuler ou se connecter.
async function ChoixLiens() {
  await connection();
  if (!(await estMembreConnecte())) return <LiensVisiteur />;
  return (
    <Link href="/tableau-de-bord" className="hover:text-neutral-900">
      Mon tableau de bord
    </Link>
  );
}

function LiensVisiteur() {
  return (
    <>
      <Link href="/postuler" className="hover:text-neutral-900">
        Postuler
      </Link>
      <Link href="/login" className="hover:text-neutral-900">
        Se connecter
      </Link>
    </>
  );
}

export function PiedDePage() {
  return (
    <footer className="border-t border-neutral-200">
      <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-8 text-sm text-neutral-500 md:px-8">
        <p>Legend Web · l&apos;espace des appelants</p>
        <nav className="flex flex-wrap gap-5">
          <a href="https://legendweb.fr/" target="_blank" rel="noopener noreferrer" className="hover:text-neutral-900">
            legendweb.fr
          </a>
          <Suspense fallback={<LiensVisiteur />}>
            <ChoixLiens />
          </Suspense>
          <Link href="/mentions-legales" className="hover:text-neutral-900">
            Mentions légales
          </Link>
          <Link href="/confidentialite" className="hover:text-neutral-900">
            Confidentialité
          </Link>
        </nav>
      </div>
    </footer>
  );
}
