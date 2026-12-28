import Link from "next/link";
import { Suspense } from "react";
import { Squelette } from "@/components/squelette";
import { connection } from "next/server";
import { Ligne } from "@/components/ligne";
import { OngletsTrouver } from "@/components/onglets";
import { jourParle } from "@/lib/heure";
import { Rafraichir } from "@/components/rafraichir";
import {
  type Bilan,
  STATUTS_RECHERCHE,
  libelleTaille,
  nomPropre,
  rechercheActive,
  zoneEpuisee,
} from "@/lib/recherches";
import { monProfil } from "@/lib/profil";
import { createClient } from "@/lib/supabase/server";
import { FormulaireRecherche } from "./formulaire";

export default function RecherchesPage() {
  return (
    <div className="flex flex-1 flex-col">
      <main className="page">
        <Suspense fallback={<div className="h-13" />}>
          <Onglets />
        </Suspense>
        <FormulaireRecherche />
        <section className="flex flex-col gap-4">
          <h2 className="text-[28px]!">Tes recherches</h2>
          <Suspense fallback={<Squelette />}>
            <Historique />
          </Suspense>
        </section>
      </main>
    </div>
  );
}

async function Onglets() {
  await connection();
  const profil = await monProfil();
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <OngletsTrouver admin={profil?.role === "admin"} />
      {profil?.role === "appelant" && profil.zone && <span className="pastille">Ta zone : {profil.zone}</span>}
    </div>
  );
}

async function Historique() {
  await connection();
  const admin = (await monProfil())?.role === "admin";
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("recherches")
    .select(
      "id, metier, niche, ville, code_postal, rayon_km, taille, statut, erreur, nb_trouves, nb_nouveaux, nb_connus, cout, auteur_email, cree_le",
    )
    .order("cree_le", { ascending: false })
    .limit(50);

  if (error) {
    return (
      <p className="rounded-[20px] bg-danger-fond px-5 py-4 text-danger">
        Lecture impossible : {error.message}
      </p>
    );
  }
  if (!data?.length) {
    return <p className="rounded-3xl border-[1.5px] border-dashed border-bord p-6 text-base text-doux">Aucune recherche pour l&apos;instant. Choisis un métier et une ville juste au-dessus.</p>;
  }

  // Où en sont les appels de chaque recherche (les erreurs de lecture laissent la colonne vide).
  const { data: bilans } = await supabase
    .from("bilan_recherches")
    .select("*")
    .in("recherche_id", data.map((r) => r.id));
  const bilanDe = new Map(((bilans ?? []) as Bilan[]).map((b) => [b.recherche_id, b]));

  const maintenant = new Date();
  return (
    <>
      <Rafraichir actif={data.some((r) => rechercheActive(r.statut))} />
      <ul className="grid grid-cols-[repeat(auto-fit,minmax(min(480px,100%),1fr))] gap-3">
        {data.map((r) => {
          const b = bilanDe.get(r.id);
          const active = rechercheActive(r.statut);
          return (
            <li key={r.id}>
              <Link href={`/recherches/${r.id}`} className="b flex h-full min-h-24 flex-col gap-3 rounded-[22px] bg-carte px-5 py-[18px] hover:bg-actif">
                <span className="flex items-start justify-between gap-4">
                  <span className="flex min-w-0 flex-col gap-1">
                    <span className="text-lg leading-tight font-semibold">
                      {r.metier} à {r.ville}
                    </span>
                    <span className="text-[15px] text-doux">
                      {[
                        r.rayon_km ? `${r.rayon_km} km autour` : "Commune seule",
                        r.taille !== "toutes" && libelleTaille(r.taille),
                        `${jourParle(r.cree_le, maintenant)}${admin && r.auteur_email ? ` par ${nomPropre(r.auteur_email.split("@")[0])}` : ""}`,
                        admin && Number(r.cout) > 0 && Number(r.cout).toLocaleString("fr-FR", { style: "currency", currency: "USD" }),
                      ]
                        .filter(Boolean)
                        .join(", ")}
                    </span>
                  </span>
                  <span className={`pastille shrink-0 ${r.statut === "echouee" ? "pastille-rouge" : active ? "pastille-ambre" : ""}`}>
                    {r.statut === "terminee"
                      ? zoneEpuisee(b)
                        ? "Tout est appelé"
                        : `${r.nb_trouves} trouvée${r.nb_trouves > 1 ? "s" : ""}`
                      : (STATUTS_RECHERCHE[r.statut] ?? r.statut)}
                  </span>
                </span>
                {b && b.total > 0 && (
                  <span className="mt-auto flex items-center gap-4">
                    <Ligne part={(b.appelees / b.total) * 100} vide={b.appelees === 0} className="flex-1" />
                    <span className="text-[15px] whitespace-nowrap text-doux tabular-nums">
                      {b.appelees} appelée{b.appelees > 1 ? "s" : ""} sur {b.total}
                    </span>
                  </span>
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </>
  );
}
