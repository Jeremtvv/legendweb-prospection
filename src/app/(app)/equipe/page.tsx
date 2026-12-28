import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { Avis } from "@/components/avis";
import { Icone } from "@/components/icones";
import { OngletsEquipe } from "@/components/onglets-equipe";
import { Squelette } from "@/components/squelette";
import { DISPONIBILITES, SITUATIONS } from "@/lib/candidatures-libelles";
import { jourDeParis, jourParle, lundiDeParis } from "@/lib/heure";
import { createClient } from "@/lib/supabase/server";
import { TeteEquipe } from "./formulaire";
import { Membres, type Membre } from "./membre";

export default function EquipePage() {
  return (
    <div className="flex flex-1 flex-col">
      <main className="page">
        <OngletsEquipe ici="/equipe" />
        <Suspense fallback={<Squelette className="" />}>
          <Contenu />
        </Suspense>
        <Avis />
      </main>
    </div>
  );
}

const VISIBLES = 4;

async function Contenu() {
  await connection();
  const supabase = await createClient();
  const [{ data, error }, { data: nouvelles, count }] = await Promise.all([
    supabase.from("equipe").select("email, nom, role, zone, fin_contrat, actif, cree_le").order("actif", { ascending: false }).order("nom"),
    supabase
      .from("candidatures")
      .select("id, prenom, nom, ville, situation, disponibilite, motivation, cree_le", { count: "exact" })
      .eq("statut", "nouvelle")
      .order("cree_le")
      .limit(VISIBLES),
  ]);
  if (error) return <p className="rounded-[20px] bg-danger-fond px-5 py-4 text-danger">Lecture impossible : {error.message}</p>;
  const equipe = data ?? [];
  const lundi = lundiDeParis();
  const appelants: Membre[] = await Promise.all(
    equipe
      .filter((m) => m.role === "appelant")
      .map(async (m) => {
        const { count: appels } = await supabase
          .from("appels")
          .select("id", { count: "exact", head: true })
          .ilike("auteur_email", m.email)
          .gte("cree_le", lundi);
        return { email: m.email, nom: m.nom, zone: m.zone, fin: m.fin_contrat, actif: m.actif, ...etatDe(m, appels ?? 0) };
      }),
  );
  const responsables = equipe.filter((m) => m.role === "admin");
  const actifs = appelants.filter((m) => m.actif).length;
  const n = count ?? 0;
  return (
    <>
      <TeteEquipe titre={actifs === 0 ? "Personne dans l'équipe pour l'instant" : `${actifs} appelant${actifs > 1 ? "s" : ""} dans l'équipe`} />
      <div className="flex flex-wrap items-start gap-5">
        <div className="flex min-w-0 flex-[999_1_560px] flex-col gap-5">
          <Membres membres={appelants} />
          <p className="px-1 text-[15px] leading-normal text-doux">
            Après sa fin de contrat, un appelant ne peut plus appeler ni chercher, mais il garde sa cagnotte pour être payé.
            « Couper l&apos;accès » lui retire tout, cagnotte comprise.
          </p>
          <section className="carte">
            <h2 className="mb-2">Responsables</h2>
            <p className="mb-2 text-base text-doux">Ils voient tout. Un appelant ne voit que ses recherches, ses entreprises et ses appels.</p>
            <ul>
              {responsables.map((r) => (
                <li key={r.email} className="rangee">
                  <Initiale nom={r.nom} />
                  <span className="flex min-w-0 flex-col">
                    <span className="text-lg font-semibold">{r.nom}</span>
                    <span className="truncate text-[15px] text-doux">{r.email}</span>
                  </span>
                </li>
              ))}
            </ul>
          </section>
        </div>

        <section className="carte flex min-w-0 flex-[1_1_340px] flex-col gap-3">
          <h2 className="mb-1">{n === 0 ? "Aucune candidature à lire" : n > 1 ? `${n} personnes veulent appeler` : "1 personne veut appeler"}</h2>
          {(nouvelles ?? []).map((c) => (
            <article key={c.id} className="flex flex-col gap-3 py-3">
              <Link href={`/equipe/candidatures#c-${c.id}`} className="flex flex-col gap-1 hover:text-vert">
                <span className="text-lg font-semibold">
                  {c.prenom} {c.nom}
                </span>
                <span className="text-base leading-snug text-doux">
                  {[c.ville, SITUATIONS[c.situation] ?? c.situation, DISPONIBILITES[c.disponibilite] ?? c.disponibilite].filter(Boolean).join(", ")}
                </span>
                <span className="line-clamp-2 text-base leading-snug text-doux">{c.motivation}</span>
              </Link>
              <div className="flex gap-2">
                <Link href={`/equipe/candidatures?ajouter=${c.id}#c-${c.id}`} className="bouton min-h-11! rounded-[14px]! bg-actif! px-4.5! text-base! text-vert!">
                  Accepter
                </Link>
                <Link href={`/equipe/candidatures?refuser=${c.id}#c-${c.id}`} className="b flex min-h-11 items-center rounded-[14px] px-4.5 text-base font-medium text-doux">
                  Refuser
                </Link>
              </div>
            </article>
          ))}
          <Link href="/equipe/candidatures" className="bouton-lien mt-auto self-start">
            {n > VISIBLES ? `Voir les ${n} candidatures` : "Toutes les candidatures"}
            <Icone nom="droite" taille={20} />
          </Link>
          <Link href="/equipe/apercu" className="bouton-lien self-start">
            Voir le site comme un appelant
            <Icone nom="droite" taille={20} />
          </Link>
        </section>
      </div>
    </>
  );
}

function Initiale({ nom }: { nom: string }) {
  return (
    <span aria-hidden className="flex size-[52px] shrink-0 items-center justify-center rounded-[18px] bg-actif text-xl font-semibold text-vert uppercase">
      {nom[0]}
    </span>
  );
}

// Ce que dit la pastille : l'accès coupé, puis la fin de contrat qui approche, puis l'activité.
function etatDe(m: { actif: boolean; fin_contrat: string | null; cree_le: string }, appels: number): Pick<Membre, "etat" | "ton"> {
  if (!m.actif) return { etat: "Accès coupé", ton: "rouge" };
  if (m.fin_contrat) {
    const jours = Math.round((Date.parse(m.fin_contrat) - Date.parse(jourDeParis())) / 86_400_000);
    if (jours < 0) return { etat: "Contrat terminé", ton: "rouge" };
    if (jours <= 14) return { etat: jours === 0 ? "Contrat fini aujourd'hui" : `Contrat fini dans ${jours} jour${jours > 1 ? "s" : ""}`, ton: "ambre" };
  }
  if (!appels && Date.now() - Date.parse(m.cree_le) < 7 * 86_400_000) return { etat: `Arrivée ${jourParle(m.cree_le)}`, ton: "" };
  return { etat: `${appels} appel${appels > 1 ? "s" : ""} cette semaine`, ton: "" };
}
