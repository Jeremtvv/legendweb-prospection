"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { ONGLETS_TROUVER, surLaPage } from "@/lib/menu";

// Les pages de « Trouver », côte à côte. Sur téléphone, la rangée défile.
export function OngletsTrouver({ admin }: { admin: boolean }) {
  const chemin = usePathname();
  const rangee = useRef<HTMLElement>(null);
  // L'onglet ouvert doit se voir sans avoir à faire défiler la rangée.
  useEffect(() => {
    const nav = rangee.current;
    const actif = nav?.querySelector<HTMLElement>("[aria-current]");
    if (!nav || !actif) return;
    const n = nav.getBoundingClientRect();
    const a = actif.getBoundingClientRect();
    nav.scrollLeft += a.left - n.left - (n.width - a.width) / 2;
  }, [chemin]);
  return (
    <nav ref={rangee} aria-label="Trouver" className="-mx-1 flex gap-1 overflow-x-auto px-1 py-1 [scrollbar-width:none]">
      {ONGLETS_TROUVER.filter((o) => (admin ? !o.appelant : !o.admin)).map((o) => (
        <Link key={o.href} href={o.href} aria-current={surLaPage(chemin, [o.href]) ? "page" : undefined} className="onglet shrink-0 whitespace-nowrap">
          {o.label}
        </Link>
      ))}
    </nav>
  );
}
