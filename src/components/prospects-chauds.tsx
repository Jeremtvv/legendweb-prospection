import Link from "next/link";
import { STATUTS_CHAUDS, STATUTS_PROSPECT, nomPropre } from "@/lib/recherches";
import { momentParle } from "@/lib/heure";
import { createClient } from "@/lib/supabase/server";

const VISIBLES = 4;

// « Ils ont dit oui » : intéressés, audits envoyés et rendez-vous, par date. Ils restent ici
// jusqu'à ce qu'on les transmette ou qu'ils disent non.
export async function ProspectsChauds({ admin, className = "" }: { admin: boolean; className?: string }) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("prospects")
    .select("id, nom, ville, statut, prochain_appel, reserve_a")
    .in("statut", STATUTS_CHAUDS)
    .order("prochain_appel", { ascending: true, nullsFirst: true })
    .limit(50);
  const lignes = data ?? [];
  const maintenant = new Date().toISOString();

  const ligne = (l: (typeof lignes)[number]) => {
    const du = !l.prochain_appel || l.prochain_appel <= maintenant;
    return (
      <li key={l.id} className="rangee justify-between gap-3!">
        <Link href={`/prospects/${l.id}`} className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="text-[17px] font-semibold">{nomPropre(l.nom) || "Prospect"}</span>
          <span className={`text-[15px] ${du ? "text-ambre" : "text-doux"}`}>
            {STATUTS_PROSPECT[l.statut]}
            {l.prochain_appel && (du ? ", à recontacter maintenant" : `, à recontacter ${momentParle(l.prochain_appel)}`)}
            {admin && l.reserve_a && `, suivi par ${nomPropre(l.reserve_a.split("@")[0])}`}
          </span>
        </Link>
        {!admin && (
          <Link href={`/prospects/${l.id}#transmettre`} aria-label={`Transmettre ${nomPropre(l.nom)}`} className="bouton-2 min-h-11! shrink-0 px-4! text-vert!">
            Transmettre
          </Link>
        )}
      </li>
    );
  };

  return (
    <section className={`carte flex flex-col gap-2 ${className}`}>
      <h2>{admin ? "Ils ont dit oui, pas encore transmis" : "Ils ont dit oui"}</h2>
      <p className="mb-2 text-base text-doux">
        {lignes.length === 0
          ? "Personne pour l'instant. Dès que tu notes « Intéressé », l'entreprise s'affiche ici et y reste."
          : admin
            ? "Les entreprises intéressées que les appelants suivent encore."
            : "Transmets-les à Kylian et Jerem, ils concluent pour toi."}
      </p>
      <ul>{lignes.slice(0, VISIBLES).map(ligne)}</ul>
      {lignes.length > VISIBLES && (
        <details>
          <summary className="bouton-lien list-none">Voir les {lignes.length - VISIBLES} autres</summary>
          <ul>{lignes.slice(VISIBLES).map(ligne)}</ul>
        </details>
      )}
    </section>
  );
}
