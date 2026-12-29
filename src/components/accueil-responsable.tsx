import Link from "next/link";
import { EquipeSemaine, type Semaine } from "@/app/(app)/tableau-de-bord/equipe-semaine";
import { Icone, type NomIcone } from "@/components/icones";
import { ProspectsChauds } from "@/components/prospects-chauds";
import { eurCourt } from "@/lib/commissions";
import { type Registre, personneADemander, telephoneLisible } from "@/lib/fiche";
import { heureDeParis, jourDeParis, jourParle, momentParle } from "@/lib/heure";
import type { Profil } from "@/lib/profil";
import { STATUTS_CHAUDS, STATUTS_PROSPECT, nomPropre, rechercheActive, workerEnMarche } from "@/lib/recherches";
import type { Relais } from "@/lib/relais";
import { createClient } from "@/lib/supabase/server";

type Attente = Relais & { prospects: { nom: string | null; telephone: string | null; ville: string | null; registre: Registre | null } | null };

// L'accueil d'un responsable : la personne à rappeler, ce qui attend, puis l'équipe.
export async function AccueilResponsable({ profil, lundi, date }: { profil: Profil; lundi: string; date: string }) {
  const supabase = await createClient();
  const minuit = heureDeParis(`${jourDeParis()}T00:00`)!;
  const [relais, demandes, emails, partis, candidatures, equipe, worker, recherches, derniers, duJour, clients] = await Promise.all([
    supabase
      .from("relais")
      .select("*, prospects(nom, telephone, ville, registre:donnees->registre)")
      .eq("etape", "a_conclure")
      .order("cree_le"),
    supabase.from("demandes_versement").select("montant, appelant_email").eq("statut", "en_attente").order("cree_le"),
    supabase.from("emails_prospection").select("id", { count: "exact", head: true }).eq("statut", "brouillon"),
    supabase.from("emails_prospection").select("id", { count: "exact", head: true }).eq("statut", "envoye").gte("envoye_le", minuit),
    supabase.from("candidatures").select("cree_le", { count: "exact" }).eq("statut", "nouvelle").order("cree_le").limit(1),
    supabase.from("equipe").select("email, nom, role, actif"),
    supabase.from("workers").select("vu_le").order("vu_le", { ascending: false }).limit(1).maybeSingle(),
    supabase.from("recherches").select("id, metier, ville, statut, nb_nouveaux, cree_le").order("cree_le", { ascending: false }).limit(4),
    supabase.from("appels").select("id, resultat, cree_le, auteur_email, prospect_id, prospects(nom)").order("cree_le", { ascending: false }).limit(4),
    supabase.from("liste_du_jour").select("id", { count: "exact", head: true }),
    supabase.from("prospects").select("id", { count: "exact", head: true }).eq("statut", "client"),
  ]);
  const membres = equipe.data ?? [];
  const nomDe = (email: string | null) =>
    membres.find((m) => m.email.toLowerCase() === (email ?? "").toLowerCase())?.nom?.split(" ")[0] || nomPropre((email ?? "").split("@")[0]) || "Quelqu'un";
  const quiAppelle = membres.filter((m) => m.role !== "admin" && m.actif);
  const semaine: Semaine[] = (
    await Promise.all(
      quiAppelle.map(async (m) => {
        const compter = (table: "appels" | "relais", colonne: string) =>
          supabase.from(table).select("id", { count: "exact", head: true }).ilike(colonne, m.email).gte("cree_le", lundi);
        const [a, i, t] = await Promise.all([
          compter("appels", "auteur_email"),
          compter("appels", "auteur_email").in("resultat", STATUTS_CHAUDS),
          compter("relais", "appelant_email"),
        ]);
        return { stagiaire: m.role === "stagiaire", email: m.email, nom: m.nom?.split(" ")[0] || m.email, valeurs: [a.count ?? 0, i.count ?? 0, t.count ?? 0] as [number, number, number] };
      }),
    )
  )
    // Un stagiaire a d'autres missions : il n'apparaît que les semaines où il appelle.
    .filter((m) => !m.stagiaire || m.valeurs[0] > 0)
    .sort((a, b) => b.valeurs[0] - a.valeurs[0]);

  const attentes = (relais.data ?? []) as unknown as Attente[];
  const premier = attentes[0];
  const p = premier?.prospects;
  const qui = personneADemander(p?.registre) ?? (nomPropre(p?.nom) || "Un prospect");
  const passeur = premier ? nomDe(premier.appelant_email) : "";
  const virements = demandes.data ?? [];
  const somme = virements.reduce((s, d) => s + Number(d.montant), 0);
  const beneficiaires = [...new Set(virements.map((d) => nomDe(d.appelant_email)))];
  const nbEmails = emails.count ?? 0;
  const nbCandidatures = candidatures.count ?? 0;
  const enMarche = workerEnMarche(worker.data?.vu_le);
  const s = (n: number) => (n > 1 ? "s" : "");

  const suite: { href: string; icone: NomIcone; titre: string; detail: string; ambre?: boolean }[] = [];
  if (attentes.length > 1)
    suite.push({
      href: "/a-conclure",
      icone: "poignee",
      titre: `${attentes.length - 1} autre${s(attentes.length - 1)} personne${s(attentes.length - 1)} à rappeler`,
      detail: `Transmise${s(attentes.length - 1)} par ${[...new Set(attentes.slice(1).map((a) => nomDe(a.appelant_email)))].join(", ")}`,
      ambre: true,
    });
  if (virements.length > 0)
    suite.push({
      href: "/argent",
      icone: "euro",
      titre: `${virements.length} virement${s(virements.length)} à faire`,
      detail: `${eurCourt(somme)} pour ${beneficiaires.join(", ")}`,
      ambre: true,
    });
  if (nbEmails > 0)
    suite.push({
      href: "/emails",
      icone: "email",
      titre: `${nbEmails} email${s(nbEmails)} à relire`,
      detail: partis.count ? `${partis.count} ${partis.count > 1 ? "sont déjà partis" : "est déjà parti"} aujourd'hui` : "Aucun n'est parti aujourd'hui",
    });
  if (nbCandidatures > 0)
    suite.push({
      href: "/equipe/candidatures",
      icone: "equipe",
      titre: `${nbCandidatures} candidature${s(nbCandidatures)}`,
      detail: `${nbCandidatures > 1 ? "La plus ancienne" : "Elle"} date ${ledu(jourParle(candidatures.data![0].cree_le))}`,
    });

  return (
    <>
      <div className="flex min-h-12 flex-wrap items-center justify-between gap-x-6 gap-y-2">
        <p className="text-xl font-medium">Bonjour {profil.nom?.split(" ")[0]}</p>
        <p className="text-[17px] text-doux first-letter:uppercase">{date}</p>
      </div>

      <div className="flex flex-wrap gap-5">
        <section className="carte-verte flex-[999_1_560px]">
          {premier ? (
            <>
              <span className="pastille self-start">
                Transmis par {passeur} {jourParle(premier.cree_le)}
              </span>
              <h1>{qui} attend ton appel</h1>
              <p className="line-clamp-4 max-w-[640px] text-xl leading-snug text-encre-douce">{premier.pourquoi}</p>
              {premier.creneau && <p className="text-lg font-semibold">Meilleur moment : {momentParle(premier.creneau)}</p>}
              <div className="mt-auto flex flex-wrap gap-3 pt-3">
                {p?.telephone && (
                  <a href={`tel:${p.telephone}`} className="bouton bouton-grand whitespace-nowrap tabular-nums">
                    <Icone nom="telephone" />
                    Appeler {telephoneLisible(p.telephone)}
                  </a>
                )}
                <Link href={`/a-conclure?relais=${premier.id}`} className="bouton-2 min-h-[72px]! rounded-[22px]! px-6! text-lg!">
                  Lire la note de {passeur}
                </Link>
              </div>
            </>
          ) : (
            <>
              <h1>Personne n&apos;attend ton appel</h1>
              <p className="max-w-[640px] text-xl leading-snug text-encre-douce">
                Dès que l&apos;équipe te transmet quelqu&apos;un, sa note s&apos;affiche ici.
              </p>
              <div className="mt-auto flex flex-wrap gap-3 pt-3">
                <Link href={duJour.count ? "/appels/mode" : "/recherches"} className="bouton bouton-grand">
                  <Icone nom={duJour.count ? "telephone" : "loupe"} />
                  {duJour.count ? `Appeler toi-même (${duJour.count})` : "Trouver des entreprises"}
                </Link>
              </div>
            </>
          )}
        </section>

        <section className="carte flex min-w-0 flex-[1_1_360px] flex-col gap-2">
          <h2 className="mb-2">Ensuite</h2>
          {suite.length === 0 && <p className="text-base text-doux">Rien d&apos;autre ne t&apos;attend. Bravo.</p>}
          {suite.map((x) => (
            <Link key={x.titre} href={x.href} className="rangee">
              <span className={`flex size-14 shrink-0 items-center justify-center rounded-[18px] ${x.ambre ? "bg-ambre-fond text-ambre" : "bg-actif text-vert"}`}>
                <Icone nom={x.icone} taille={24} />
              </span>
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="text-lg leading-tight font-semibold">{x.titre}</span>
                <span className="text-[15px] text-doux">{x.detail}</span>
              </span>
              <Icone nom="droite" taille={20} className="text-doux" />
            </Link>
          ))}
        </section>
      </div>

      <div className="flex flex-wrap gap-5">
        <EquipeSemaine equipe={semaine} />
        <section className="carte flex min-w-0 flex-[1_1_360px] flex-col gap-3.5">
          <h2>Recherche automatique</h2>
          <p className={`flex items-center gap-3 text-lg font-semibold ${enMarche ? "text-vert" : "text-ambre"}`}>
            <span aria-hidden className={`size-3.5 rounded-full ${enMarche ? "bg-vert" : "bg-ambre"}`} />
            {enMarche ? "En marche" : "Arrêtée"}
          </p>
          <p className="text-base leading-normal text-doux">
            {enMarche
              ? "Elle cherche les entreprises et leurs numéros toute seule."
              : `${worker.data?.vu_le ? `Dernier signe ${momentParle(worker.data.vu_le)}. ` : ""}Lance-la sur l'ordinateur (lancer.bat) : les recherches en attente partiront toutes seules.`}
          </p>
          <Link href="/recherches" className="bouton-lien mt-auto self-start">
            Lancer une recherche
            <Icone nom="droite" taille={20} />
          </Link>
        </section>
      </div>

      <ProspectsChauds admin />

      <div className="flex flex-wrap gap-5">
        <section className="carte min-w-0 flex-[1_1_400px]">
          <div className="mb-2 flex items-center justify-between gap-3">
            <h2>Derniers appels</h2>
            <Link href="/appels" className="bouton-lien">
              {duJour.count ?? 0} à appeler
            </Link>
          </div>
          {derniers.data?.length ? (
            derniers.data.map((a) => (
              <Link key={a.id} href={`/prospects/${a.prospect_id}`} className="rangee justify-between py-2.5!">
                <span className="flex min-w-0 flex-col">
                  <span className="text-[17px] font-semibold">{nomPropre((a.prospects as unknown as { nom: string } | null)?.nom) || "Entreprise"}</span>
                  <span className="text-[15px] text-doux">
                    {nomDe(a.auteur_email)}, {momentParle(a.cree_le)}
                  </span>
                </span>
                <span className="pastille shrink-0">{STATUTS_PROSPECT[a.resultat] ?? a.resultat}</span>
              </Link>
            ))
          ) : (
            <p className="text-base text-doux">Aucun appel noté pour l&apos;instant.</p>
          )}
        </section>
        <section className="carte min-w-0 flex-[1_1_400px]">
          <div className="mb-2 flex items-center justify-between gap-3">
            <h2>Dernières recherches</h2>
            <Link href="/clients" className="bouton-lien">
              {clients.count ?? 0} client{s(clients.count ?? 0)}
            </Link>
          </div>
          {recherches.data?.length ? (
            recherches.data.map((r) => (
              <Link key={r.id} href={`/recherches/${r.id}`} className="rangee justify-between py-2.5!">
                <span className="flex min-w-0 flex-col">
                  <span className="text-[17px] font-semibold">
                    {r.metier} à {r.ville}
                  </span>
                  <span className="text-[15px] text-doux first-letter:uppercase">{jourParle(r.cree_le)}</span>
                </span>
                <span className={`pastille shrink-0 ${rechercheActive(r.statut) ? "pastille-ambre" : ""}`}>
                  {rechercheActive(r.statut) ? "En cours" : r.statut === "echouee" ? "Échouée" : `${r.nb_nouveaux} nouvelle${s(r.nb_nouveaux)}`}
                </span>
              </Link>
            ))
          ) : (
            <p className="text-base text-doux">Aucune recherche pour l&apos;instant.</p>
          )}
        </section>
      </div>
    </>
  );
}

const ledu = (jour: string) => (/^\d/.test(jour) ? `du ${jour}` : jour.startsWith("aujourd") || jour === "hier" ? `d'${jour}` : `de ${jour}`);
