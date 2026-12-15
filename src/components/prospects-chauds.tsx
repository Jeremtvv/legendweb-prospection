import Link from "next/link";
import { STATUTS_CHAUDS, STATUTS_PROSPECT, dateCourte, nomPropre } from "@/lib/recherches";
import { createClient } from "@/lib/supabase/server";

// « Mes prospects chauds » : intéressés, audits envoyés et rendez-vous, par date. Ils restent ici
// jusqu'à ce qu'on les transmette ou qu'ils disent non.
export async function ProspectsChauds({ admin }: { admin: boolean }) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("prospects")
    .select("id, nom, ville, statut, prochain_appel, reserve_a")
    .in("statut", STATUTS_CHAUDS)
    .order("prochain_appel", { ascending: true, nullsFirst: true })
    .limit(50);
  const lignes = data ?? [];
  const maintenant = new Date().toISOString();

  return (
    <section className="mt-8 rounded-2xl border border-amber-300 p-5">
      <h2 className="font-semibold">
        {admin ? "Prospects chauds de l'équipe" : "Mes prospects chauds"} ({lignes.length})
      </h2>
      {lignes.length === 0 ? (
        <p className="mt-2 text-sm text-neutral-500">
          Personne pour l&apos;instant. Dès que tu notes « Intéressé », l&apos;entreprise s&apos;affiche ici et y reste.
        </p>
      ) : (
        <ul className="mt-3 divide-y divide-neutral-200 text-sm">
          {lignes.map((l) => {
            const du = !l.prochain_appel || l.prochain_appel <= maintenant;
            return (
              <li key={l.id} className="flex flex-wrap items-center justify-between gap-3 py-2.5">
                <Link href={`/prospects/${l.id}`} className="hover:underline">
                  <span className="font-medium">{nomPropre(l.nom) || "Prospect"}</span>
                  <span className="text-neutral-500"> · {nomPropre(l.ville) || "—"}</span>
                  <span className={`block ${du ? "font-medium text-amber-700" : "text-neutral-500"}`}>
                    {STATUTS_PROSPECT[l.statut]}
                    {l.prochain_appel &&
                      ` · à recontacter ${du ? "maintenant" : `le ${dateCourte(l.prochain_appel)}`}`}
                    {admin && l.reserve_a && ` · ${l.reserve_a.split("@")[0]}`}
                  </span>
                </Link>
                {!admin && (
                  <Link
                    href={`/prospects/${l.id}#transmettre`}
                    className="rounded-lg border border-emerald-400 px-3 py-1.5 text-emerald-800 hover:bg-neutral-50"
                  >
                    Transmettre aux responsables
                  </Link>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
