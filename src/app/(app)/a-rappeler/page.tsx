import Link from "next/link";
import { Suspense } from "react";
import { Squelette } from "@/components/squelette";
import { connection } from "next/server";
import { telephoneLisible } from "@/lib/fiche";
import { STATUTS_CHAUDS, STATUTS_PROSPECT, dateCourte, nomPropre } from "@/lib/recherches";
import { monProfil } from "@/lib/profil";
import { createClient } from "@/lib/supabase/server";

// Les prospects à rappeler, à part de la pile des nouveaux : rappels promis et « pas de réponse » à retenter.
export default function ARappelerPage() {
  return (
    <div className="flex flex-1 flex-col">
      <main className="mx-auto w-full max-w-5xl flex-1 p-6 md:p-10">
        <h1 className="text-2xl font-semibold">À rappeler</h1>
        <p className="mt-1 text-neutral-600">
          Tes prospects chauds, tes rappels promis et les entreprises qui n&apos;ont pas répondu, rangés par date. Aucune obligation : rappelle
          quand ça t&apos;arrange, sans trop attendre pour ne pas perdre un prospect intéressé.
        </p>
        <Suspense fallback={<Squelette className="mt-6" />}>
          <Contenu />
        </Suspense>
      </main>
    </div>
  );
}

type Ligne = {
  id: string;
  nom: string | null;
  ville: string | null;
  telephone: string | null;
  statut: string;
  prochain_appel: string | null;
  essais_sans_reponse: number;
};

async function Contenu() {
  await connection();
  const supabase = await createClient();
  const profil = await monProfil();
  let requete = supabase
    .from("prospects")
    .select("id, nom, ville, telephone, statut, prochain_appel, essais_sans_reponse")
    .in("statut", ["a_rappeler", "pas_de_reponse", ...STATUTS_CHAUDS])
    .eq("canal", "telephone")
    .order("prochain_appel", { ascending: true, nullsFirst: true })
    .limit(300);
  // Un admin voit tout : ici, seulement les siens et ceux que personne ne suit.
  if (profil?.role === "admin") requete = requete.or(`reserve_a.is.null,reserve_a.eq."${profil.email}"`);
  const { data } = await requete;
  const lignes = (data ?? []) as Ligne[];
  const chauds = lignes.filter((l) => STATUTS_CHAUDS.includes(l.statut));
  const rappels = lignes.filter((l) => l.statut === "a_rappeler");
  const sansReponse = lignes.filter((l) => l.statut === "pas_de_reponse");

  return (
    <>
      <Bloc
        titre={`Prospects chauds (${chauds.length})`}
        vide="Aucun prospect chaud pour l'instant."
        lignes={chauds}
        detail={(l) =>
          `${STATUTS_PROSPECT[l.statut]}${l.prochain_appel ? ` · à recontacter le ${dateCourte(l.prochain_appel)}` : ""}`
        }
      />
      <Bloc
        titre={`Rappels promis (${rappels.length})`}
        vide="Aucun rappel promis."
        lignes={rappels}
        detail={(l) => (l.prochain_appel ? `prévu le ${dateCourte(l.prochain_appel)}` : "sans date")}
      />
      <Bloc
        titre={`Pas de réponse, à retenter (${sansReponse.length})`}
        aide="L'entreprise était peut-être fermée ce jour-là : un deuxième essai un autre jour vaut le coup."
        vide="Aucun pour l'instant."
        lignes={sansReponse}
        detail={(l) =>
          `${l.essais_sans_reponse >= 3 ? "Dernier essai" : `${l.essais_sans_reponse} essai${l.essais_sans_reponse > 1 ? "s" : ""} sur 3`}${
            l.prochain_appel ? ` · nouvel essai conseillé le ${dateCourte(l.prochain_appel)}` : ""
          }`
        }
      />
    </>
  );
}

function Bloc({
  titre,
  aide,
  vide,
  lignes,
  detail,
}: {
  titre: string;
  aide?: string;
  vide: string;
  lignes: Ligne[];
  detail: (l: Ligne) => string;
}) {
  const maintenant = new Date().toISOString();
  return (
    <section className="mt-8">
      <h2 className="font-semibold">{titre}</h2>
      {aide && <p className="mt-1 text-sm text-neutral-500">{aide}</p>}
      {lignes.length === 0 ? (
        <p className="mt-2 text-sm text-neutral-500">{vide}</p>
      ) : (
        <ul className="mt-3 divide-y divide-neutral-200 rounded-2xl border border-neutral-200 text-sm">
          {lignes.map((l) => {
            const du = !l.prochain_appel || l.prochain_appel <= maintenant;
            return (
              <li key={l.id}>
                <Link href={`/prospects/${l.id}`} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 hover:bg-neutral-50">
                  <span>
                    <span className="font-medium">{nomPropre(l.nom) || "Prospect"}</span>
                    <span className="text-neutral-500"> · {nomPropre(l.ville) || "—"}</span>
                    <span className={`block ${du ? "text-amber-700" : "text-neutral-500"}`}>{detail(l)}</span>
                  </span>
                  {l.telephone && <span className="text-neutral-600">{telephoneLisible(l.telephone)}</span>}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
