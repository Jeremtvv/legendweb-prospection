"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

type Lien = { href: string; label: string; admin?: boolean; appelant?: boolean };

const GROUPES: { titre: string; liens: Lien[] }[] = [
  {
    titre: "Appeler",
    liens: [
      { href: "/", label: "Tableau de bord" },
      { href: "/appels", label: "Appels du jour" },
      { href: "/a-conclure", label: "À conclure", admin: true },
      { href: "/a-conclure", label: "Mes transmis", appelant: true },
      { href: "/gains", label: "Ma cagnotte", appelant: true },
      { href: "/clients", label: "Clients", admin: true },
    ],
  },
  {
    titre: "Trouver",
    liens: [
      { href: "/recherches", label: "Recherches" },
      { href: "/prospects", label: "Prospects" },
    ],
  },
  {
    titre: "Apprendre",
    liens: [{ href: "/guides", label: "Guides" }],
  },
  {
    titre: "Gérer",
    liens: [{ href: "/equipe", label: "Équipe", admin: true }],
  },
];

function actif(chemin: string, href: string) {
  return href === "/" ? chemin === "/" : chemin === href || chemin.startsWith(`${href}/`);
}

// Le menu de gauche, rangé par groupes, avec la page ouverte mise en avant.
export function LiensLateraux({ admin }: { admin: boolean }) {
  return <MenuLateral chemin={usePathname()} admin={admin} />;
}

// Sans page active : affiché le temps que l'adresse soit connue.
export function MenuLateral({ chemin, admin }: { chemin: string; admin: boolean }) {
  return (
    <nav className="flex flex-col gap-6">
      {GROUPES.filter((g) => admin || g.liens.some((l) => (admin ? !l.appelant : !l.admin))).map((g) => (
        <div key={g.titre}>
          <p className="px-3 text-xs font-medium tracking-wide text-neutral-500 uppercase">{g.titre}</p>
          <ul className="mt-2 flex flex-col gap-0.5">
            {g.liens.filter((l) => (admin ? !l.appelant : !l.admin)).map((l) => (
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
export function LiensMobiles({ admin }: { admin: boolean }) {
  return <MenuMobile chemin={usePathname()} admin={admin} />;
}

export function MenuMobile({ chemin, admin }: { chemin: string; admin: boolean }) {
  return (
    <nav className="flex gap-1 overflow-x-auto">
      {GROUPES.flatMap((g) => g.liens).filter((l) => (admin ? !l.appelant : !l.admin)).map((l) => (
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
