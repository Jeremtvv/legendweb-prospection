import Link from "next/link";
import { cocherDemarrage } from "@/app/(app)/tableau-de-bord/actions";
import { Icone } from "@/components/icones";
import { ProspectsChauds } from "@/components/prospects-chauds";
import { dateFr } from "@/lib/commissions";
import { jourDeParis } from "@/lib/heure";
import { chargerMissions, echeance } from "@/lib/missions";
import type { Profil } from "@/lib/profil";
import { createClient } from "@/lib/supabase/server";

const VISIBLES = 4;

const DEMARRAGE = [
  { cle: "mot_de_passe", nom: "Choisir ton mot de passe", lien: "/mot-de-passe" },
  { cle: "guide", nom: "Lire le guide avant ton premier appel", lien: "/guides/reussir-un-appel" },
];

// L'accueil d'un stagiaire : ses missions d'abord, puis un peu de prospection. Rien sur l'argent.
export async function AccueilStagiaire({ profil, lundi, date }: { profil: Profil; lundi: string; date: string }) {
  const supabase = await createClient();
  const compte = { count: "exact", head: true } as const;
  const [{ aFaire }, duJour, semaine, transmis, moi] = await Promise.all([
    chargerMissions(),
    supabase.from("liste_du_jour").select("id", compte),
    supabase.from("appels").select("id", compte).ilike("auteur_email", profil.email).gte("cree_le", lundi),
    supabase.from("relais").select("id", compte).ilike("appelant_email", profil.email),
    supabase.from("equipe").select("demarrage").eq("email", profil.email).maybeSingle(),
  ]);
  const fini = !!profil.fin_contrat && profil.fin_contrat < jourDeParis();
  const coche = (moi.data?.demarrage ?? {}) as Record<string, boolean>;
  const reste = DEMARRAGE.filter((e) => !coche[e.cle]);
  const aAppeler = duJour.count ?? 0;
  const appels = semaine.count ?? 0;
  const s = (n: number) => (n > 1 ? "s" : "");

  return (
    <>
      <div className="flex min-h-12 flex-wrap items-center justify-between gap-x-6 gap-y-2">
        <p className="text-xl font-medium">Bonjour {profil.nom?.split(" ")[0] || profil.email.split("@")[0]}</p>
        <p className="text-[17px] text-doux first-letter:uppercase">{date}</p>
      </div>

      <div className="flex flex-wrap gap-5">
        <section className="carte-verte entre flex-[999_1_560px]">
          {fini ? (
            <>
              <h1>Ton stage est terminé</h1>
              <p className="text-xl leading-normal text-encre-douce">
                Depuis le {dateFr(profil.fin_contrat!)}, tu ne peux plus appeler ni lancer de recherche. Merci pour ton travail !
              </p>
              <Link href="/messages" className="bouton bouton-grand self-start">
                Écrire à un responsable
                <Icone nom="droite" />
              </Link>
            </>
          ) : aFaire.length > 0 ? (
            <>
              <h1>
                {aFaire.length} mission{s(aFaire.length)} à faire
              </h1>
              <ul className="flex flex-col gap-3">
                {aFaire.slice(0, VISIBLES).map((m) => {
                  const e = echeance(m.pour_le);
                  return (
                    <li key={m.id} className="flex flex-col text-xl leading-snug break-words">
                      <span className="font-semibold">{m.titre}</span>
                      {e && <span className="text-[17px] text-encre-douce">{e.texte}</span>}
                    </li>
                  );
                })}
              </ul>
              <Link href="/missions" className="bouton bouton-grand mt-auto self-start">
                {aFaire.length > VISIBLES ? "Voir toutes mes missions" : "Ouvrir mes missions"}
                <Icone nom="droite" />
              </Link>
            </>
          ) : (
            <>
              <h1>Aucune mission en attente</h1>
              <p className="text-xl leading-normal text-encre-douce">
                Jerem et Kylian t&apos;en donneront ici. En attendant, tu peux faire un peu de prospection.
              </p>
              <Link href={aAppeler > 0 ? "/appels/mode" : "/recherches"} className="bouton bouton-grand self-start">
                <Icone nom={aAppeler > 0 ? "telephone" : "loupe"} />
                {aAppeler > 0 ? "Appeler des entreprises" : "Trouver des entreprises"}
              </Link>
            </>
          )}
        </section>

        {!fini && reste.length > 0 && (
          <section className="carte flex flex-[1_1_360px] flex-col gap-2">
            <h2 className="mb-2">Pour bien commencer</h2>
            <ul>
              {reste.map((e) => (
                <li key={e.cle} className="rangee flex-wrap justify-between gap-3!">
                  <Link href={e.lien} className="min-w-0 flex-[1_1_180px] text-[17px] font-semibold hover:text-vert">
                    {e.nom}
                  </Link>
                  <form action={cocherDemarrage}>
                    <input type="hidden" name="cle" value={e.cle} />
                    <button type="submit" className="bouton-2 min-h-11! px-4!">
                      C&apos;est fait
                    </button>
                  </form>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>

      {!fini && (
        <div className="flex flex-wrap gap-5">
          <section className="carte flex flex-[1_1_360px] flex-col gap-3">
            <h2>Un peu de prospection</h2>
            <p className="text-lg">
              {aAppeler > 0 ? `${aAppeler} entreprise${s(aAppeler)} à appeler.` : "Personne à appeler pour l'instant : cherche des entreprises, ou prends-en dans « Repérées pour toi »."}
            </p>
            <p className="text-base text-doux">
              Cette semaine : {appels} appel{s(appels)}. Depuis le début : {transmis.count ?? 0} transmis.
            </p>
            <div className="mt-auto flex flex-wrap gap-x-5 gap-y-2 pt-2">
              {aAppeler > 0 && (
                <Link href="/appels/mode" className="bouton-lien">
                  <Icone nom="telephone" taille={20} />
                  Appeler
                </Link>
              )}
              <Link href="/recherches" className="bouton-lien">
                Trouver des entreprises
              </Link>
              <Link href="/liste-partagee" className="bouton-lien">
                Repérées pour toi
              </Link>
            </div>
          </section>
          <ProspectsChauds admin={false} className="flex-[1_1_400px]" />
        </div>
      )}
    </>
  );
}
