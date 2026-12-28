import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { Entete, EnteteVide } from "@/components/entete";
import { Icone } from "@/components/icones";
import { Marque } from "@/components/liens-menu";
import { estMembreConnecte } from "@/lib/session";

export const BOUTON_PRINCIPAL = "bouton";
export const BOUTON_SECONDAIRE = "bouton-2";

// La barre des pages publiques : un membre connecté retrouve le menu de l'outil,
// un visiteur voit « Se connecter » et « Postuler ».
export function EnteteAccueil() {
  return (
    <Suspense fallback={<EnteteVide />}>
      <Choix />
    </Suspense>
  );
}

async function Choix() {
  await connection();
  return (await estMembreConnecte()) ? <Entete /> : <BarreVisiteur />;
}

function BarreVisiteur() {
  return (
    <header className="sticky top-0 z-30 bg-fond print:hidden">
      <div className="mx-auto flex w-full max-w-[1312px] items-center justify-between gap-3 px-[clamp(16px,4vw,32px)] py-4">
        <Marque />
        <nav aria-label="Menu" className="flex items-center gap-1 sm:gap-3">
          <Link href="/login" className="bouton-lien px-2 whitespace-nowrap text-clair! sm:px-4">
            Se connecter
          </Link>
          <Link href="/postuler" className="bouton min-h-12! px-4! text-base! sm:px-5!">
            Postuler
          </Link>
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
    <footer className="print:hidden">
      <div className="mx-auto flex w-full max-w-[1312px] flex-wrap items-center justify-between gap-4 px-[clamp(16px,4vw,32px)] py-8 text-[15px] text-doux">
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
