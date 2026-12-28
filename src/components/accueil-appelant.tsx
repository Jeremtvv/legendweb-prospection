import Link from "next/link";
import { Objectif } from "@/app/(app)/tableau-de-bord/objectif";
import { Icone } from "@/components/icones";
import { LigneHoraires } from "@/components/ligne-horaires";
import { type Etape, PremierJour } from "@/components/premier-jour";
import { ProspectsChauds } from "@/components/prospects-chauds";
import { chargerBonus } from "@/lib/bonus";
import { type Contrat, type Demande, type Versement, avecFin, cagnotte, clientsValides, dateFr, eurCourt, prochainPalier } from "@/lib/commissions";
import { type Registre, personneADemander } from "@/lib/fiche";
import { jourDeParis } from "@/lib/heure";
import type { Profil } from "@/lib/profil";
import { STATUTS_CHAUDS, nomPropre } from "@/lib/recherches";
import { createClient } from "@/lib/supabase/server";

// L'accueil d'un appelant, dans l'ordre de sa journée : appeler, ses prospects chauds, sa semaine, ses gains.
export async function AccueilAppelant({ profil, lundi, date }: { profil: Profil; lundi: string; date: string }) {
  const supabase = await createClient();
  const email = profil.email;
  const compte = { count: "exact", head: true } as const;
  const [duJour, premier, libres, semaine, unAppel, uneRecherche, moi, facturation, relais, contrats, versements, demandes, gains] =
    await Promise.all([
      supabase.from("liste_du_jour").select("id", compte),
      supabase
        .from("liste_du_jour")
        .select("id, nom, ville, statut")
        .order("rang")
        .order("prochain_appel", { ascending: true, nullsFirst: false })
        .order("priorite", { ascending: false })
        .order("cree_le")
        .limit(1)
        .maybeSingle(),
      supabase.rpc("liste_partagee"),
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
  const transmis = relais.count ?? 0;
  const mesContrats = avecFin(contrats.data as Contrat[] | null, profil.fin_contrat);
  const fini = !!profil.fin_contrat && profil.fin_contrat < jourDeParis();
  const k = cagnotte(
    mesContrats,
    (versements.data ?? []) as Versement[],
    (demandes.data ?? []) as Pick<Demande, "montant" | "statut">[],
    gains.bonus,
  );
  const palier = prochainPalier(clientsValides(mesContrats), gains.paliers);
  const coche = (moi.data?.demarrage ?? {}) as Record<string, boolean>;
  const reperees = (libres.data ?? []).length;
  const prenom = profil.nom?.split(" ")[0] || email.split("@")[0];

  const etapes: Etape[] = [
    {
      cle: "mot_de_passe",
      nom: "Choisir ton mot de passe",
      duree: "1 minute",
      titre: "Choisis ton mot de passe",
      texte: "Tu te connectes ensuite avec, sans attendre un email.",
      bouton: "Choisir mon mot de passe",
      lien: "/mot-de-passe",
      fait: !!coche.mot_de_passe,
    },
    {
      cle: "guide",
      nom: "Lire « Réussir un appel »",
      duree: "Lecture courte",
      titre: "Lis le guide avant de décrocher",
      texte: "Comment te présenter, quoi répondre quand on te dit non, et ce qu'il ne faut jamais promettre.",
      bouton: "Ouvrir le guide",
      lien: "/guides/reussir-un-appel",
      fait: !!coche.guide,
    },
    {
      cle: "contrat",
      nom: "Signer ton contrat",
      duree: "Avec Jerem ou Kylian",
      titre: "Signe ton contrat",
      texte: "Écris à Jerem ou Kylian : ils te l'envoient et répondent à tes questions sur les commissions.",
      bouton: "Leur écrire",
      lien: "/messages",
      fait: !!coche.contrat,
    },
    {
      nom: "Trouver tes premières entreprises",
      duree: "Elles sont à toi pendant 15 jours",
      titre: reperees > 0 ? "Prends tes premières entreprises" : "Trouve tes premières entreprises",
      texte:
        reperees > 0
          ? `Kylian et Jerem en ont repéré ${reperees} pour l'équipe. Prends celles que tu veux appeler.`
          : "Choisis un métier et une ville : l'outil te sort les entreprises, avec leur nom et leur adresse.",
      bouton: reperees > 0 ? "Voir les entreprises" : "Lancer une recherche",
      lien: reperees > 0 ? "/liste-partagee" : "/recherches",
      fait: (uneRecherche.count ?? 0) > 0 || aAppeler > 0,
    },
    {
      nom: "Passer ton premier appel",
      duree: "Entre 10 h et 13 h, ou 14 h et 20 h",
      titre: "Appelle la première",
      texte: "Son nom, ce qu'il faut dire et les réponses aux objections : tout est à l'écran. Vise juste un « oui » pour l'audit gratuit.",
      bouton: "Commencer à appeler",
      lien: "/appels/mode",
      fait: (unAppel.count ?? 0) > 0,
    },
    {
      nom: "Ajouter ton SIRET pour être payé",
      duree: "Quand tu l'as, rien ne presse",
      titre: "Ajoute ton SIRET",
      texte: "Il apparaît sur tes factures. Tu peux appeler avant de l'avoir, mais il le faut pour retirer ta cagnotte.",
      bouton: "Ajouter mon SIRET",
      lien: "/gains",
      fait: !!facturation.data?.siret,
    },
  ];
  const reste = etapes.filter((e) => !e.fait);

  // Avant le premier appel, l'accueil est le parcours de démarrage.
  if (!fini && (unAppel.count ?? 0) === 0 && reste.length > 0) return <PremierJour prenom={prenom} etapes={etapes} />;

  const p = premier.data as { id: string; nom: string; ville: string | null; statut: string } | null;
  const fiche = p && (await supabase.from("prospects").select("donnees").eq("id", p.id).maybeSingle()).data;
  const personne = personneADemander((fiche?.donnees as { registre?: Registre } | null)?.registre);
  const qui = p && (personne ? `${personne} (${nomPropre(p.nom)})` : nomPropre(p.nom));

  return (
    <>
      <div className="flex min-h-12 flex-wrap items-center justify-between gap-x-6 gap-y-2">
        <p className="text-xl font-medium">Bonjour {prenom}</p>
        <p className="text-[17px] text-doux first-letter:uppercase">
          {date}
          {profil.zone && `, zone ${profil.zone}`}
        </p>
      </div>

      <div className="flex flex-wrap gap-5">
        <section className="carte-verte entre flex-[999_1_560px] gap-7!">
          {fini ? (
            <>
              <h1>Ton contrat est terminé</h1>
              <p className="text-xl leading-normal text-encre-douce">
                Depuis le {dateFr(profil.fin_contrat!)}, tu ne peux plus appeler ni lancer de recherche. Tu gardes ta cagnotte et
                tes commissions.
              </p>
              <Link href="/messages" className="bouton bouton-grand self-start">
                Écrire à un responsable
                <Icone nom="droite" />
              </Link>
            </>
          ) : aAppeler > 0 ? (
            <>
              <h1>
                {aAppeler} entreprise{aAppeler > 1 ? "s" : ""} {aAppeler > 1 ? "t'attendent" : "t'attend"}
              </h1>
              {p && (
                <p className="text-xl leading-normal text-encre-douce">
                  {p.statut === "a_rappeler"
                    ? `${qui} attend ton rappel. On commence par là.`
                    : STATUTS_CHAUDS.includes(p.statut)
                      ? `${qui} a dit oui, il faut reprendre contact. On commence par là.`
                      : `On commence par ${qui}${p.ville ? `, à ${nomPropre(p.ville)}` : ""}.`}
                </p>
              )}
              <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
                <Link href="/appels/mode" className="bouton bouton-grand">
                  <Icone nom="telephone" taille={24} />
                  Commencer mes appels
                </Link>
                <Link href="/a-rappeler" className="bouton-lien">
                  Voir mes rappels
                </Link>
                <Link href="/appels" className="bouton-lien">
                  Voir la liste
                </Link>
              </div>
              <div className="mt-auto pt-2">
                <LigneHoraires />
              </div>
            </>
          ) : (
            <>
              <h1>Personne à appeler pour l&apos;instant</h1>
              <p className="text-xl leading-normal text-encre-douce">
                {reperees > 0
                  ? `${reperees} entreprise${reperees > 1 ? "s" : ""} repérée${reperees > 1 ? "s" : ""} par Kylian et Jerem ${reperees > 1 ? "attendent" : "attend"} un appelant.`
                  : "Choisis un métier et une ville pour trouver de nouvelles entreprises."}
              </p>
              <Link href={reperees > 0 ? "/liste-partagee" : "/recherches"} className="bouton bouton-grand self-start">
                {reperees > 0 ? "Voir les entreprises" : "Trouver des entreprises"}
                <Icone nom="droite" />
              </Link>
            </>
          )}
        </section>
        {!fini && <ProspectsChauds admin={false} className="flex-[1_1_400px]" />}
      </div>

      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(300px,100%),1fr))] gap-5">
        <Objectif
          appels={appels.length}
          objectif={(moi.data?.objectif_semaine as number | null) ?? null}
          detail={`${joints} ${joints > 1 ? "ont" : "a"} décroché, ${interesses} intéressé${interesses > 1 ? "s" : ""}, ${transmis} transmis.`}
        />
        <Tuile href="/gains" titre="Ma cagnotte" chiffre={eurCourt(k.disponible)}>
          {k.disponible > 0 ? "Prêts à retirer." : `${eurCourt(k.acquis)} gagnés au total.`}
          {palier && ` Encore ${palier.manque} client${palier.manque > 1 ? "s" : ""} avant ton bonus de ${eurCourt(Number(palier.bonus))}.`}
        </Tuile>
        {fini ? null : reste.length > 0 ? (
          <Tuile href={reste[0].lien} titre="Bien démarrer" chiffre={`${etapes.length - reste.length} sur ${etapes.length}`}>
            Il reste : {reste.map((e) => e.nom.charAt(0).toLowerCase() + e.nom.slice(1)).join(", ")}.
          </Tuile>
        ) : null}
        {!fini && (
          <Tuile href="/liste-partagee" titre="Repérées pour toi" chiffre={String(reperees)}>
            {reperees > 0 ? "Des entreprises choisies par Kylian et Jerem." : "Rien de nouveau pour l'instant."}
          </Tuile>
        )}
      </div>
    </>
  );
}

function Tuile({ href, titre, chiffre, children }: { href: string; titre: string; chiffre: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="b carte flex flex-col gap-3.5 py-6!">
      <span className="flex min-h-11 items-center justify-between text-[17px] font-semibold">
        {titre}
        <Icone nom="droite" className="text-vert" />
      </span>
      <span className="chiffre text-[40px] leading-tight">{chiffre}</span>
      <span className="text-base text-doux">{children}</span>
    </Link>
  );
}
