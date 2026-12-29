import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { BarreAJour } from "@/components/barre-a-jour";
import { Entete, EnteteVide } from "@/components/entete";
import { Marque } from "@/components/liens-menu";
import { doitChoisirMotDePasse, estMembreConnecte } from "@/lib/session";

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
  const membre = await estMembreConnecte();
  if (!membre && (await doitChoisirMotDePasse())) return <EnteteVide />;
  return (
    <>
      <BarreAJour membre={membre} />
      {membre ? <Entete /> : <BarreVisiteur />}
    </>
  );
}

function BarreVisiteur() {
  return (
    <header className="sticky top-0 z-30 bg-fond print:hidden">
      <div className="mx-auto flex w-full max-w-[1312px] items-center justify-between gap-3 px-[clamp(16px,4vw,32px)] py-4">
        <Marque court />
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

// Le bouton principal : postuler (visiteur) ou ouvrir l'outil (membre).
const GRAND = "bouton min-h-16! rounded-[20px]! px-[30px]! text-[19px]!";

export function BoutonAction() {
  return (
    <Suspense fallback={<BoutonPostuler />}>
      <ChoixBouton />
    </Suspense>
  );
}

function BoutonPostuler() {
  return (
    <Link href="/postuler" className={GRAND}>
      Postuler en deux minutes
    </Link>
  );
}

async function ChoixBouton() {
  await connection();
  if (!(await estMembreConnecte())) return <BoutonPostuler />;
  return (
    <Link href="/tableau-de-bord" className={GRAND}>
      Ouvrir mon tableau de bord
    </Link>
  );
}

// En bas de page : un membre connecté va à son tableau de bord, un visiteur peut postuler ou se connecter.
async function ChoixLiens() {
  await connection();
  if (!(await estMembreConnecte())) return <LiensVisiteur />;
  return (
    <Link href="/tableau-de-bord" className="inline-flex min-h-11 items-center hover:text-neutral-900">
      Mon tableau de bord
    </Link>
  );
}

function LiensVisiteur() {
  return (
    <>
      <Link href="/postuler" className="inline-flex min-h-11 items-center hover:text-neutral-900">
        Postuler
      </Link>
      <Link href="/login" className="inline-flex min-h-11 items-center hover:text-neutral-900">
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
        <nav className="flex flex-wrap gap-x-5">
          <a href="https://legendweb.fr/" target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center hover:text-neutral-900">
            legendweb.fr
          </a>
          <Suspense fallback={<LiensVisiteur />}>
            <ChoixLiens />
          </Suspense>
          <Link href="/mentions-legales" className="inline-flex min-h-11 items-center hover:text-neutral-900">
            Mentions légales
          </Link>
          <Link href="/confidentialite" className="inline-flex min-h-11 items-center hover:text-neutral-900">
            Confidentialité
          </Link>
        </nav>
      </div>
    </footer>
  );
}
