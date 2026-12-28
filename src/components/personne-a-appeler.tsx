import Link from "next/link";
import { jourDeParis } from "@/lib/heure";
import { monProfil } from "@/lib/profil";
import { createClient } from "@/lib/supabase/server";

const PRINCIPAL = "rounded-lg bg-emerald-700 px-5 py-3 font-medium text-white hover:bg-emerald-800";
const SECOND = "rounded-lg border border-neutral-300 px-5 py-3 font-medium hover:bg-neutral-50";

// La liste d'appels est vide : on dit pourquoi, et quoi faire pour la remplir.
// passes : en mode appel, la personne vient de faire le tour de sa liste.
export async function PersonneAAppeler({ passes = false, admin }: { passes?: boolean; admin: boolean }) {
  const supabase = await createClient();
  const profil = await monProfil();
  const fini = !admin && !!profil?.fin_contrat && profil.fin_contrat < jourDeParis();
  const [{ data: libres }, { count }] = await Promise.all([
    admin || fini ? Promise.resolve({ data: [] }) : supabase.rpc("liste_partagee"),
    supabase.from("prospects").select("id", { count: "exact", head: true }).eq("statut", "a_appeler").is("telephone", null),
  ]);
  const aPrendre = (libres ?? []).length;
  const sansNumero = count ?? 0;

  return (
    <div className="mt-6 rounded-2xl border border-neutral-200 p-8 text-center">
      <p className="text-xl font-semibold">{passes ? "Tu as fait le tour de ta liste." : "Personne à appeler pour l'instant."}</p>
      {fini ? (
        <p className="mt-2 text-neutral-600">
          Ton contrat est terminé. Pour reprendre,{" "}
          <Link href="/messages" className="underline">
            écris à un responsable
          </Link>
          .
        </p>
      ) : (
        <>
          <p className="mt-2 text-neutral-600">
            {aPrendre > 0
              ? `${aPrendre} entreprise${aPrendre > 1 ? "s" : ""} repérée${aPrendre > 1 ? "s" : ""} par les responsables ${aPrendre > 1 ? "attendent" : "attend"} un appelant.`
              : "Lance une recherche par métier et par ville pour trouver des entreprises."}
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-3">
            {aPrendre > 0 && (
              <Link href="/liste-partagee" className={PRINCIPAL}>
                Prendre des entreprises
              </Link>
            )}
            <Link href="/recherches" className={aPrendre > 0 ? SECOND : PRINCIPAL}>
              Lancer une recherche
            </Link>
          </div>
          <p className="mx-auto mt-5 max-w-lg text-sm text-neutral-500">
            Une entreprise arrive ici dès qu&apos;elle a un numéro de téléphone. Une recherche ne le donne pas : cherche-le, puis
            ajoute-le sur la fiche.
            {sansNumero > 0 && (
              <>
                {" "}
                <Link href="/prospects?statut=a_appeler&tri=recent" className="underline">
                  {sansNumero} entreprise{sansNumero > 1 ? "s" : ""} sans numéro
                </Link>
              </>
            )}
          </p>
        </>
      )}
      {passes && (
        <Link href="/appels/mode" className="mt-5 inline-block text-sm underline">
          Reprendre les prospects passés
        </Link>
      )}
    </div>
  );
}
