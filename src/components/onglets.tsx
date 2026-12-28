"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ONGLETS_TROUVER, surLaPage } from "@/lib/menu";

// Les pages de « Trouver », côte à côte. Sur téléphone, la rangée défile.
export function OngletsTrouver({ admin }: { admin: boolean }) {
  const chemin = usePathname();
  return (
    <nav aria-label="Trouver" className="-mx-1 flex gap-1 overflow-x-auto px-1 py-1 [scrollbar-width:none]">
      {ONGLETS_TROUVER.filter((o) => (admin ? !o.appelant : !o.admin)).map((o) => (
        <Link key={o.href} href={o.href} aria-current={surLaPage(chemin, [o.href]) ? "page" : undefined} className="onglet shrink-0 whitespace-nowrap">
          {o.label}
        </Link>
      ))}
    </nav>
  );
}
