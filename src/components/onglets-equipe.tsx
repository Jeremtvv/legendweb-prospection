import Link from "next/link";

const ONGLETS = [
  { href: "/equipe", label: "Les personnes" },
  { href: "/equipe/candidatures", label: "Candidatures" },
  { href: "/equipe/connexions", label: "Connexions" },
] as const;

// Les vues de « Équipe » : le trait vert et le point ambre marquent celle qui est ouverte.
export function OngletsEquipe({ ici }: { ici: (typeof ONGLETS)[number]["href"] }) {
  return (
    <nav aria-label="Équipe" className="flex flex-wrap gap-x-3 gap-y-1 self-start">
      {ONGLETS.map(({ href, label }) => {
        const ouvert = href === ici;
        return (
          <Link
            key={href}
            href={href}
            aria-current={ouvert ? "page" : undefined}
            className={`relative inline-flex min-h-11 items-center pr-7 pb-2.5 text-lg ${ouvert ? "font-semibold text-vert" : "font-medium text-doux hover:text-clair"}`}
          >
            {label}
            <span aria-hidden className={`absolute inset-x-0 bottom-[5px] h-1 rounded ${ouvert ? "bg-vert" : "bg-actif"}`} />
            {ouvert && <span aria-hidden className="surgit absolute -right-[7px] bottom-0 z-1 size-3.5 rounded-full bg-ambre" />}
          </Link>
        );
      })}
    </nav>
  );
}
