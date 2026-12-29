"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { seDeconnecter } from "@/app/actions";
import { Icone } from "@/components/icones";
import { AUTRES_ADMIN, AUTRES_APPELANT, type Entree, MENU_ADMIN, MENU_APPELANT, surLaPage } from "@/lib/menu";

type Props = {
  admin: boolean;
  nonLus: number;
  aRappeler: number;
  candidatures?: number;
  nom?: string;
  email: string;
  detail?: string;
};

function Pastille({ n, className }: { n: number; className: string }) {
  if (n <= 0) return null;
  return (
    <span className={`h-5 min-w-5 rounded-full bg-ambre px-1 text-center text-[13px] leading-5 font-bold text-encre ${className}`}>
      {n > 99 ? "99+" : n}
    </span>
  );
}

// La barre du haut sur ordinateur, et la même en bas de l'écran sur téléphone et tablette.
export function BarreHaut(props: Props) {
  const chemin = usePathname();
  const menu = props.admin ? MENU_ADMIN : MENU_APPELANT;
  const compte = (e: Entree) =>
    e.badge === "rappels" ? props.aRappeler : e.badge === "candidatures" ? (props.candidatures ?? 0) : 0;
  // Pendant les appels, rien ne distrait : la page a sa propre barre, avec « Quitter ».
  if (chemin === "/appels/mode") return null;

  return (
    <>
      <header className="sticky top-0 z-30 bg-fond print:hidden">
        <div className="mx-auto flex w-full max-w-[1312px] items-center justify-between gap-6 px-[clamp(16px,4vw,32px)] py-4">
          <Marque />
          <nav aria-label="Menu" className="hidden gap-1 lg:flex">
            {menu.map((e) => {
              const actif = surLaPage(chemin, e.pages);
              return (
                <Link
                  key={e.href}
                  href={e.href}
                  aria-current={actif ? "page" : undefined}
                  className={`b inline-flex min-h-11 items-center gap-2 rounded-[14px] px-[18px] text-base whitespace-nowrap ${
                    actif ? "bg-actif font-semibold text-vert" : "font-medium text-doux hover:text-clair"
                  }`}
                >
                  {e.label}
                  <Pastille n={compte(e)} className="" />
                </Link>
              );
            })}
          </nav>
          <div className="flex items-center gap-3">
            <Link
              href="/messages"
              aria-label={props.nonLus > 0 ? `Messages, ${props.nonLus} non lu${props.nonLus > 1 ? "s" : ""}` : "Messages"}
              aria-current={surLaPage(chemin, ["/messages"]) ? "page" : undefined}
              className="b relative flex size-12 items-center justify-center bg-carte text-clair aria-[current]:bg-actif aria-[current]:text-vert"
              style={{ borderRadius: 16 }}
            >
              <Icone nom="message" />
              <Pastille n={props.nonLus} className="absolute -top-1 -right-1" />
            </Link>
            <Compte key={chemin} {...props} chemin={chemin} />
          </div>
        </div>
      </header>

      <nav
        aria-label="Menu du bas"
        className="menu-bas fixed inset-x-0 bottom-0 z-30 flex gap-0.5 rounded-t-3xl bg-carte px-1.5 pt-2 pb-[max(12px,env(safe-area-inset-bottom))] lg:hidden print:hidden"
      >
        {menu.map((e) => {
          const actif = surLaPage(chemin, e.pages);
          return (
            <Link
              key={e.href}
              href={e.href}
              aria-current={actif ? "page" : undefined}
              // Chaque entrée prend la place de son mot : « Aujourd'hui » ne déborde pas sur sa voisine.
              className={`relative flex min-h-14 flex-auto flex-col items-center justify-center gap-1 text-xs whitespace-nowrap max-[379px]:text-[13px] max-[359px]:text-[12px] ${
                actif ? "bg-actif font-semibold text-vert" : "font-medium text-doux"
              }`}
              style={{ borderRadius: 16 }}
            >
              <Icone nom={e.icone} />
              {e.label}
              <Pastille n={compte(e)} className="absolute top-0.5 left-1/2 ml-1.5" />
            </Link>
          );
        })}
      </nav>
    </>
  );
}

// La lettre en haut à droite : le reste des pages, le mot de passe et la déconnexion.
function Compte({ admin, nom, email, detail, chemin }: Props & { chemin: string }) {
  const [ouvert, setOuvert] = useState(false);
  const boite = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!ouvert) return;
    const dehors = (e: MouseEvent) => {
      if (!boite.current?.contains(e.target as Node)) setOuvert(false);
    };
    const echap = (e: KeyboardEvent) => e.key === "Escape" && setOuvert(false);
    document.addEventListener("mousedown", dehors);
    document.addEventListener("keydown", echap);
    return () => {
      document.removeEventListener("mousedown", dehors);
      document.removeEventListener("keydown", echap);
    };
  }, [ouvert]);
  const ligne = "flex min-h-11 w-full items-center rounded-[14px] px-3.5 text-left text-base hover:bg-actif aria-[current]:text-vert";

  return (
    <div ref={boite} className="relative">
      <button
        type="button"
        onClick={() => setOuvert((o) => !o)}
        aria-expanded={ouvert}
        aria-label="Mon compte et les autres pages"
        className="b flex size-12 cursor-pointer items-center justify-center bg-actif text-lg font-semibold text-vert uppercase"
        style={{ borderRadius: 16 }}
      >
        {(nom || email).slice(0, 1) || "?"}
      </button>
      {ouvert && (
        <div className="entre absolute top-full right-0 z-40 mt-2 max-h-[calc(100dvh-6rem)] w-72 overflow-y-auto rounded-3xl border-[1.5px] border-bord bg-carte p-2.5">
          <div className="px-3.5 pt-2 pb-3">
            <p className="truncate font-semibold">{nom || email}</p>
            {detail && <p className="text-[15px] text-doux">{detail}</p>}
          </div>
          <ul className="border-y-[1.5px] border-actif py-2">
            {(admin ? AUTRES_ADMIN : AUTRES_APPELANT).map((l) => (
              <li key={l.href}>
                <Link href={l.href} aria-current={chemin === l.href ? "page" : undefined} onClick={() => setOuvert(false)} className={ligne}>
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
          <div className="pt-2">
            <Link href="/mot-de-passe" onClick={() => setOuvert(false)} className={ligne}>
              Changer mon mot de passe
            </Link>
            <form action={seDeconnecter}>
              <button type="submit" className={`${ligne} cursor-pointer text-doux`}>
                Me déconnecter
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export function Marque({ court = false }: { court?: boolean }) {
  return (
    <Link href="/" aria-label="Legend Web, accueil" className="flex shrink-0 items-center gap-3">
      <svg aria-hidden viewBox="0 0 32 32" width="38" height="38" className="shrink-0">
        <rect width="32" height="32" rx="8" fill="#10231a" />
        <path d="M8.5 6v17h8.5L25.5 11" fill="none" stroke="#c3e99f" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="25.5" cy="24" r="3.2" fill="#f5b445" />
      </svg>
      <span className={`text-lg font-semibold whitespace-nowrap ${court ? "max-[430px]:hidden" : ""}`}>Legend Web</span>
    </Link>
  );
}
