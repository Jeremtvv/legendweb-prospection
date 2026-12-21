import Link from "next/link";
import { cocherDemarrage } from "@/app/(app)/tableau-de-bord/actions";
import { Objectif } from "@/app/(app)/tableau-de-bord/objectif";
import { ProgressionBonus } from "@/components/progression-bonus";
import { ProspectsChauds } from "@/components/prospects-chauds";
import { chargerBonus } from "@/lib/bonus";
import { type Contrat, type Demande, type Versement, avecFin, cagnotte, clientsValides, dateFr, eur } from "@/lib/commissions";
import { jourDeParis } from "@/lib/heure";
import { nombreARappeler } from "@/lib/messages";
import type { Profil } from "@/lib/profil";
import { STATUTS_CHAUDS } from "@/lib/recherches";
import { createClient } from "@/lib/supabase/server";

// L'accueil d'un appelant, dans l'ordre de sa journée : appeler, ses prospects chauds, sa semaine, ses gains.
export async function AccueilAppelant({ profil, lundi, date }: { profil: Profil; lundi: string; date: string }) {
  const supabase = await createClient();
  const email = profil.email;
  const compte = { count: "exact", head: true } as const;
  const [duJour, rappels, semaine, unAppel, uneRecherche, moi, facturation, relais, contrats, versements, demandes, gains] =
    await Promise.all([
      supabase.from("liste_du_jour").select("id", compte),
      nombreARappeler(),
      supabase.from("appels").select("resultat").ilike("auteur_email", email).gte("cree_le", lundi).limit(2000),
      supabase.from("appels").select("id", compte).ilike("auteur_email", email),
      supabase.from("recherches").select("id", compte).ilike("auteur_email", email),
      supabase.from("equipe").select("objectif_semaine, demarrage").eq("email", email).maybeSingle(),
      supabase.from("facturation").select("siret").eq("email", email).maybeSingle(),
      supabase.from("relais").select("id", compte).ilike("appelant_email", email).gte("cree_le", lundi),
      supabase.from("contrats").select("*").ilike("appelant_email", email),
      supabase.from("versements").select("*").ilike("appelant_email", email),
      supabase.from("demandes_versement").select("montant, statut").ilike("appelant_email", email),
      chargerBonus(email),
    ]);

  const aAppeler = duJour.count ?? 0;
  const appels = semaine.data ?? [];
  const joints = appels.filter((a) => a.resultat !== "pas_de_reponse").length;
  const interesses = appels.filter((a) => STATUTS_CHAUDS.includes(a.resultat)).length;
  const mesContrats = avecFin(contrats.data as Contrat[] | null, profil.fin_contrat);
  const fini = !!profil.fin_contrat && profil.fin_contrat < jourDeParis();
  const k = cagnotte(
    mesContrats,
    (versements.data ?? []) as Versement[],
    (demandes.data ?? []) as Pick<Demande, "montant" | "statut">[],
    gains.bonus,
  );
  const coche = (moi.data?.demarrage ?? {}) as Record<string, boolean>;

  const etapes: Etape[] = [
    { cle: "mot_de_passe", texte: "Choisir ton mot de passe", lien: "/mot-de-passe", fait: !!coche.mot_de_passe },
    { cle: "guide", texte: "Lire le guide « Réussir un appel »", lien: "/guides/reussir-un-appel", fait: !!coche.guide },
    { cle: "contrat", texte: "Signer ton contrat avec Jerem ou Kylian", lien: "/messages", fait: !!coche.contrat },
    { texte: "Ajouter ton SIRET pour être payé", lien: "/gains", fait: !!facturation.data?.siret },
    { texte: "Trouver tes premières entreprises", lien: "/recherches", fait: (uneRecherche.count ?? 0) > 0 || aAppeler > 0 },
    { texte: "Passer ton premier appel", lien: "/appels/mode", fait: (unAppel.count ?? 0) > 0 },
  ];
  const reste = etapes.filter((e) => !e.fait).length;

  return (
    <>
      <p className="text-sm text-neutral-500">{date}</p>
      <h1 className="mt-1 text-2xl font-semibold">Bonjour {profil.nom?.split(" ")[0] || email.split("@")[0]}</h1>
      {profil.zone && (
        <p className="mt-2 inline-block rounded-full border border-emerald-300 px-3 py-1 text-sm text-emerald-800">
          Ta zone : {profil.zone}
        </p>
      )}

      <section className="mt-6 rounded-2xl border border-emerald-300 bg-emerald-50 p-6">
        {fini ? (
          <p>
            Ton contrat s&apos;est terminé le {dateFr(profil.fin_contrat!)} : tu ne peux plus appeler ni lancer de recherche. Tu
            gardes ta cagnotte et tes commissions. Pour reprendre,{" "}
            <Link href="/messages" className="underline">
              écris à un responsable
            </Link>
            .
          </p>
        ) : aAppeler > 0 ? (
          <>
            <p className="text-lg">
              <span className="font-semibold text-emerald-700">{aAppeler}</span> entreprise{aAppeler > 1 ? "s" : ""} à
              appeler aujourd&apos;hui
              {rappels > 0 && `, dont ${rappels} à recontacter`}.
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-5">
              <Link
                href="/appels/mode"
                className="rounded-xl bg-emerald-700 px-7 py-4 text-lg font-medium text-white hover:bg-emerald-800"
              >
                Commencer mes appels
              </Link>
              <Link href="/appels" className="text-sm underline">
                Voir la liste
              </Link>
              <Link href="/recherches" className="text-sm underline">
                Trouver d&apos;autres entreprises
              </Link>
            </div>
          </>
        ) : (
          <>
            <p className="text-lg">Rien à appeler pour l&apos;instant. Trouve de nouvelles entreprises dans ta zone.</p>
            <div className="mt-4 flex flex-wrap items-center gap-5">
              <Link
                href="/recherches"
                className="rounded-xl bg-emerald-700 px-7 py-4 text-lg font-medium text-white hover:bg-emerald-800"
              >
                Lancer une recherche
              </Link>
              <Link href="/liste-partagee" className="text-sm underline">
                Voir les entreprises à prendre
              </Link>
            </div>
          </>
        )}
      </section>

      {reste > 0 && !fini && <BienDemarrer etapes={etapes} reste={reste} />}

      {!fini && <ProspectsChauds admin={false} />}

      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-neutral-200 p-5">
          <h2 className="font-semibold">Ma semaine</h2>
          <Objectif appels={appels.length} objectif={(moi.data?.objectif_semaine as number | null) ?? null} />
          <dl className="mt-4 grid grid-cols-3 gap-3 text-sm">
            <Chiffre n={joints} texte={joints > 1 ? "ont décroché" : "a décroché"} />
            <Chiffre n={interesses} texte={interesses > 1 ? "intéressés" : "intéressé"} />
            <Chiffre n={relais.count ?? 0} texte={(relais.count ?? 0) > 1 ? "transmis" : "transmis"} />
          </dl>
        </section>

        <section className="rounded-2xl border border-neutral-200 p-5">
          <h2 className="font-semibold">Ma cagnotte</h2>
          <p className="mt-2 text-3xl font-semibold text-emerald-700">{eur(k.disponible)}</p>
          <p className="text-sm text-neutral-500">
            {k.actifs} client{k.actifs > 1 ? "s" : ""} abonné{k.actifs > 1 ? "s" : ""} · {eur(k.acquis)} gagnés au total
          </p>
          <div className="mt-4">
            <ProgressionBonus valides={clientsValides(mesContrats)} paliers={gains.paliers} />
          </div>
          <Link href="/gains" className="mt-4 inline-block text-sm underline">
            Voir le détail ou retirer
          </Link>
        </section>
      </div>
    </>
  );
}

// cle : étape que l'appelant coche lui-même ; sans clé, le site voit tout seul qu'elle est faite.
type Etape = { cle?: string; texte: string; lien: string; fait: boolean };

function BienDemarrer({ etapes, reste }: { etapes: Etape[]; reste: number }) {
  return (
    <section className="mt-8 rounded-2xl border border-neutral-200 p-5">
      <h2 className="font-semibold">
        Bien démarrer{" "}
        <span className="font-normal text-neutral-500">
          ({etapes.length - reste} sur {etapes.length})
        </span>
      </h2>
      <ul className="mt-3 flex flex-col gap-2 text-sm">
        {etapes.map((e) => (
          <li key={e.texte} className="flex flex-wrap items-center justify-between gap-3">
            <span className="flex items-center gap-3">
              <span aria-hidden className={e.fait ? "text-emerald-700" : "text-neutral-400"}>
                {e.fait ? "✓" : "○"}
              </span>
              {e.fait ? (
                <span className="text-neutral-500">{e.texte}</span>
              ) : (
                <Link href={e.lien} className="underline">
                  {e.texte}
                </Link>
              )}
            </span>
            {e.cle && !e.fait && (
              <form action={cocherDemarrage}>
                <input type="hidden" name="cle" value={e.cle} />
                <button type="submit" className="rounded-lg border border-neutral-300 px-3 py-1 hover:bg-neutral-50">
                  C&apos;est fait
                </button>
              </form>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

function Chiffre({ n, texte }: { n: number; texte: string }) {
  return (
    <div className="flex flex-col-reverse">
      <dt className="text-neutral-600">{texte}</dt>
      <dd className="text-2xl font-semibold">{n}</dd>
    </div>
  );
}
