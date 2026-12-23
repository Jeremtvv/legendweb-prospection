"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { seDeconnecter } from "@/app/actions";

type Lien = {
  href: string;
  label: string;
  aide?: string;
  admin?: boolean;
  appelant?: boolean;
  badge?: "messages" | "rappels" | "candidatures";
};
type Categorie = { titre: string; liens: Lien[] };

// Les pages, rangées par catégorie. Une catégorie à un seul lien devient un lien direct (à son nom).
const CATEGORIES: Categorie[] = [
  { titre: "Tableau de bord", liens: [{ href: "/tableau-de-bord", label: "Tableau de bord" }] },
  {
    titre: "Appeler",
    liens: [
      { href: "/appels", label: "Appels du jour", aide: "Les nouveaux prospects et les rappels du jour" },
      { href: "/selection", label: "Notre sélection", aide: "Les entreprises étudiées une par une, à appeler par nous", admin: true },
      { href: "/a-rappeler", label: "À rappeler", aide: "Rappels promis et pas de réponse", badge: "rappels" },
      { href: "/liste-partagee", label: "Liste partagée", aide: "Les entreprises à faire prendre aux appelants", admin: true },
      { href: "/liste-partagee", label: "À prendre", aide: "Des entreprises repérées par les responsables", appelant: true },
      { href: "/a-conclure", label: "À conclure", aide: "Les prospects chauds transmis", admin: true },
      { href: "/a-conclure", label: "Mes transmis", aide: "Où en sont tes prospects chauds", appelant: true },
      { href: "/messages", label: "Messages", aide: "Les conversations par prospect", badge: "messages" },
    ],
  },
  {
    titre: "Trouver",
    liens: [
      { href: "/recherches", label: "Recherches", aide: "Lancer une recherche par métier et ville" },
      { href: "/prospects", label: "Prospects", aide: "Toutes les entreprises trouvées" },
      { href: "/carte", label: "Carte", aide: "Où on a déjà cherché et appelé, en France" },
      { href: "/emails", label: "Emails", aide: "Relire et envoyer les emails de prospection", admin: true },
    ],
  },
  {
    titre: "Suivi",
    liens: [
      { href: "/clients", label: "Clients", aide: "Les clients signés", admin: true },
      { href: "/gains", label: "Ma cagnotte", aide: "Tes commissions et tes retraits", appelant: true },
    ],
  },
  { titre: "Apprendre", liens: [{ href: "/guides", label: "Guides", aide: "SEO, GEO, réussir un appel…" }] },
  {
    titre: "Gérer",
    liens: [
      { href: "/equipe", label: "Équipe", aide: "Appelants, plans, bonus, versements", admin: true },
      { href: "/equipe/candidatures", label: "Candidatures", aide: "Les personnes qui veulent devenir appelant", admin: true, badge: "candidatures" },
      { href: "/etat", label: "État du système", aide: "Le programme qui cherche les prospects", admin: true },
    ],
  },
];

type Props = { admin: boolean; nonLus: number; aRappeler: number; candidatures?: number; email: string; detail?: string };

function visibles(admin: boolean) {
  return CATEGORIES.map((c) => ({ ...c, liens: c.liens.filter((l) => (admin ? !l.appelant : !l.admin)) })).filter(
    (c) => c.liens.length > 0,
  );
}

function actif(chemin: string, href: string) {
  return href === "/" ? chemin === "/" : chemin === href || chemin.startsWith(`${href}/`);
}

function Pastille({ n }: { n: number }) {
  if (n <= 0) return null;
  return <span className="ml-1.5 inline-block rounded-full bg-emerald-700 px-1.5 py-px text-xs font-medium text-white">{n}</span>;
}

// La barre du haut : les catégories, chacune avec son menu déroulant.
export function BarreHaut(props: Props) {
  const chemin = usePathname();
  const [ouvert, setOuvert] = useState<string | null>(null);
  const [mobile, setMobile] = useState(false);
  const barre = useRef<HTMLDivElement>(null);
  const categories = visibles(props.admin);
  const compte = (l: Lien) =>
    l.badge === "messages" ? props.nonLus : l.badge === "rappels" ? props.aRappeler : l.badge === "candidatures" ? (props.candidatures ?? 0) : 0;

  // On ferme les menus quand on change de page, ou qu'on clique ailleurs / appuie sur Échap.
  const [cheminVu, setCheminVu] = useState(chemin);
  if (chemin !== cheminVu) {
    setCheminVu(chemin);
    setOuvert(null);
    setMobile(false);
  }
  useEffect(() => {
    const dehors = (e: MouseEvent) => {
      if (barre.current && !barre.current.contains(e.target as Node)) setOuvert(null);
    };
    const echap = (e: KeyboardEvent) => e.key === "Escape" && setOuvert(null);
    document.addEventListener("mousedown", dehors);
    document.addEventListener("keydown", echap);
    return () => {
      document.removeEventListener("mousedown", dehors);
      document.removeEventListener("keydown", echap);
    };
  }, []);

  return (
    <div ref={barre} className="mx-auto flex h-20 w-full max-w-7xl items-center justify-between gap-6 px-4 md:px-8">
      <Marque />

      <nav className="hidden items-center gap-2 md:flex">
        {categories.map((c) => {
          const total = c.liens.reduce((s, l) => s + compte(l), 0);
          const estActive = c.liens.some((l) => actif(chemin, l.href));
          const style = `flex items-center rounded-lg px-4 py-2 text-base ${
            estActive ? "bg-emerald-50 font-medium text-emerald-700" : "text-neutral-600 hover:text-neutral-900"
          }`;
          if (c.liens.length === 1) {
            const l = c.liens[0];
            return (
              <Link key={c.titre} href={l.href} className={style}>
                {l.label}
                <Pastille n={total} />
              </Link>
            );
          }
          return (
            <div
              key={c.titre}
              className="relative"
              onMouseEnter={() => setOuvert(c.titre)}
              onMouseLeave={() => setOuvert((o) => (o === c.titre ? null : o))}
            >
              <button
                type="button"
                aria-expanded={ouvert === c.titre}
                onClick={() => setOuvert(c.titre)}
                className={style}
              >
                {c.titre}
                <Pastille n={total} />
                <svg aria-hidden viewBox="0 0 20 20" className={`ml-1 h-[18px] w-[18px] fill-current transition ${ouvert === c.titre ? "rotate-180" : ""}`}>
                  <path d="M5.5 7.5 10 12l4.5-4.5" stroke="currentColor" strokeWidth="1.6" fill="none" strokeLinecap="round" />
                </svg>
              </button>
              {ouvert === c.titre && (
                <div className="absolute top-full left-1/2 z-40 w-[22rem] -translate-x-1/2 pt-2">
                  <ul className="rounded-2xl border border-neutral-200 bg-[var(--background)] p-2 shadow-xl">
                    {c.liens.map((l) => (
                      <li key={l.label}>
                        <Link
                          href={l.href}
                          className={`block rounded-xl px-4 py-3 hover:bg-neutral-100 ${actif(chemin, l.href) ? "bg-neutral-100" : ""}`}
                        >
                          <span className="flex items-center text-base font-medium">
                            {l.label}
                            <Pastille n={compte(l)} />
                          </span>
                          {l.aide && <span className="mt-0.5 block text-sm text-neutral-500">{l.aide}</span>}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          );
        })}
      </nav>

      <div className="hidden md:block">
        <Compte {...props} ouvert={ouvert === "compte"} basculer={() => setOuvert((o) => (o === "compte" ? null : "compte"))} />
      </div>

      <button
        type="button"
        onClick={() => setMobile((m) => !m)}
        aria-expanded={mobile}
        className="rounded-lg border border-neutral-300 px-4 py-2 text-[15px] md:hidden"
      >
        Menu
        <Pastille n={props.nonLus + props.aRappeler} />
      </button>

      {mobile && (
        <div className="absolute inset-x-0 top-20 z-40 max-h-[calc(100vh-5rem)] overflow-y-auto border-b border-neutral-200 bg-[var(--background)] px-4 py-4 md:hidden">
          {categories.map((c) => (
            <div key={c.titre} className="mb-4">
              <p className="px-2 text-xs font-medium tracking-wide text-neutral-500 uppercase">{c.titre}</p>
              <ul className="mt-1">
                {c.liens.map((l) => (
                  <li key={l.label}>
                    <Link
                      href={l.href}
                      className={`flex items-center rounded-lg px-2 py-2 text-sm ${actif(chemin, l.href) ? "bg-neutral-100 font-medium" : ""}`}
                    >
                      {l.label}
                      <Pastille n={compte(l)} />
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
          <div className="border-t border-neutral-200 pt-3 text-sm">
            <p className="px-2 text-neutral-500">{props.email}</p>
            <Link href="/mot-de-passe" className="block px-2 py-2">
              Changer mon mot de passe
            </Link>
            <form action={seDeconnecter}>
              <button type="submit" className="px-2 py-2">
                Se déconnecter
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

function Compte({ email, detail, ouvert, basculer }: Props & { ouvert: boolean; basculer: () => void }) {
  return (
    <div className="relative">
      <button
        type="button"
        onClick={basculer}
        aria-expanded={ouvert}
        title={email}
        className="flex h-11 w-11 items-center justify-center rounded-full bg-emerald-700 text-lg font-semibold text-white uppercase"
      >
        {email.slice(0, 1) || "?"}
      </button>
      {ouvert && (
        <div className="absolute top-full right-0 z-40 w-64 pt-2">
          <div className="rounded-2xl border border-neutral-200 bg-[var(--background)] p-2 text-sm shadow-xl">
            <p className="truncate px-3 pt-2 font-medium">{email}</p>
            {detail && <p className="px-3 text-xs text-neutral-500">{detail}</p>}
            <Link href="/mot-de-passe" className="mt-2 block rounded-xl px-3 py-2 hover:bg-neutral-100">
              Changer mon mot de passe
            </Link>
            <form action={seDeconnecter}>
              <button type="submit" className="w-full rounded-xl px-3 py-2 text-left hover:bg-neutral-100">
                Se déconnecter
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export function Marque() {
  return (
    <Link href="/" className="flex shrink-0 items-center gap-2.5">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/icon.svg" alt="" width={38} height={38} />
      <span className="leading-tight">
        <span className="block text-lg font-semibold">Legend Web</span>
        <span className="block text-[13px] text-neutral-500">Prospection</span>
      </span>
    </Link>
  );
}
