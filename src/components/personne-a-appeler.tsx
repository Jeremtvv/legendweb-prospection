import Link from "next/link";
import { Icone } from "@/components/icones";
import { jourDeParis } from "@/lib/heure";
import { monProfil } from "@/lib/profil";
import { createClient } from "@/lib/supabase/server";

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
    <section className="carte-verte suivante w-full max-w-[860px] sm:p-12!">
      <h1 className="sm:text-[56px]!">{passes ? "Ta liste est vide, bien joué." : "Personne à appeler pour l'instant"}</h1>
      {fini ? (
        <>
          <p className="text-[19px] leading-normal text-encre-douce">{profil?.role === "stagiaire" ? "Ton stage est terminé" : "Ton contrat est terminé"}. Pour reprendre, écris à un responsable.</p>
          <Link href="/messages" className="bouton bouton-grand self-start">
            Écrire à un responsable
          </Link>
        </>
      ) : (
        <>
          <p className="text-[19px] leading-normal text-encre-douce">
            {aPrendre > 0
              ? `${aPrendre} entreprise${aPrendre > 1 ? "s" : ""} repérée${aPrendre > 1 ? "s" : ""} par les responsables ${aPrendre > 1 ? "attendent" : "attend"} un appel.`
              : "Choisis un métier et une ville pour trouver de nouvelles entreprises."}
          </p>
          <div className="flex flex-wrap gap-3">
            {aPrendre > 0 && (
              <Link href="/liste-partagee" className="bouton min-h-[60px]!">
                Prendre des entreprises
                <Icone nom="droite" taille={20} />
              </Link>
            )}
            <Link href="/recherches" className={aPrendre > 0 ? "bouton-2 min-h-[60px]!" : "bouton min-h-[60px]!"}>
              Lancer une recherche
            </Link>
            {passes && (
              <Link href="/appels/mode" className="bouton-2 min-h-[60px]!">
                Revoir celles que j&apos;ai passées
              </Link>
            )}
          </div>
          <p className="max-w-xl text-base text-encre-douce">
            Une entreprise arrive ici dès qu&apos;elle a un numéro de téléphone.
            {sansNumero > 0 && (
              <>
                {" "}
                <Link href="/prospects?statut=a_appeler&tri=recent" className="font-medium text-encre! underline underline-offset-4">
                  {sansNumero === 1 ? "1 entreprise n'en a pas encore" : `${sansNumero} entreprises n'en ont pas encore`}
                </Link>
                {" "}: cherche-le, puis ajoute-le sur sa fiche.
              </>
            )}
          </p>
        </>
      )}
    </section>
  );
}
