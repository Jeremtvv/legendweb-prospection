"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const GROUPES = [
  {
    titre: "Appeler",
    liens: [
      { href: "/", label: "Tableau de bord" },
      { href: "/appels", label: "Appels du jour" },
      { href: "/clients", label: "Clients" },
    ],
  },
  {
    titre: "Trouver",
    liens: [
      { href: "/recherches", label: "Recherches" },
      { href: "/prospects", label: "Prospects" },
    ],
  },
];

function actif(chemin: string, href: string) {
  return href === "/" ? chemin === "/" : chemin === href || chemin.startsWith(`${href}/`);
}

// Le menu de gauche, rangé par groupes, avec la page ouverte mise en avant.
export function LiensLateraux() {
  return <MenuLateral chemin={usePathname()} />;
}

// Sans page active : affiché le temps que l'adresse soit connue.
export function MenuLateral({ chemin }: { chemin: string }) {
  return (
    <nav className="flex flex-col gap-6">
      {GROUPES.map((g) => (
        <div key={g.titre}>
          <p className="px-3 text-xs font-medium tracking-wide text-neutral-500 uppercase">{g.titre}</p>
          <ul className="mt-2 flex flex-col gap-0.5">
            {g.liens.map((l) => (
              <li key={l.href}>
                <Link
                  href={l.href}
                  className={`block rounded-lg px-3 py-2 text-sm ${
                    actif(chemin, l.href)
                      ? "bg-neutral-100 font-medium text-neutral-900"
                      : "text-neutral-600 hover:bg-neutral-50 hover:text-neutral-900"
                  }`}
                >
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  );
}

// Sur téléphone : les mêmes liens, en une ligne qui défile.
export function LiensMobiles() {
  return <MenuMobile chemin={usePathname()} />;
}

export function MenuMobile({ chemin }: { chemin: string }) {
  return (
    <nav className="flex gap-1 overflow-x-auto">
      {GROUPES.flatMap((g) => g.liens).map((l) => (
        <Link
          key={l.href}
          href={l.href}
          className={`shrink-0 rounded-lg px-3 py-1.5 text-sm ${
            actif(chemin, l.href) ? "bg-neutral-100 font-medium" : "text-neutral-600"
          }`}
        >
          {l.label}
        </Link>
      ))}
    </nav>
  );
}
