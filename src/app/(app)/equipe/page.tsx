import Link from "next/link";
import { Suspense } from "react";
import { headers } from "next/headers";
import { connection } from "next/server";
import { Avis } from "@/components/avis";
import { Icone } from "@/components/icones";
import { OngletsEquipe } from "@/components/onglets-equipe";
import { Squelette } from "@/components/squelette";
import { DISPONIBILITES, SITUATIONS } from "@/lib/candidatures-libelles";
import { emailBranche } from "@/lib/email";
import { jourDeParis, jourParle, lundiDeParis } from "@/lib/heure";
import { messageConnexion } from "@/lib/message-connexion";
import { monProfil } from "@/lib/profil";
import { createClient } from "@/lib/supabase/server";
import { TeteEquipe } from "./formulaire";
import { type Membre, Personnes, type Responsable } from "./membre";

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
  const [{ data, error }, { data: comptes }, { data: contrats }, { data: nouvelles, count }, h, moi, { data: proprio }] = await Promise.all([
    supabase.from("equipe").select("email, nom, role, zone, fin_contrat, actif, cree_le, proprietaire, acces_complet").order("actif", { ascending: false }).order("nom"),
    // À part : tant que la base n'a pas cette colonne (migration du 28/12), la page marche, sans « Jamais connecté ».
    supabase.from("equipe").select("email").is("compte_id", null),
    supabase.from("contrats").select("appelant_email"),
    supabase
      .from("candidatures")
      .select("id, prenom, nom, ville, situation, disponibilite, motivation, cree_le", { count: "exact" })
      .eq("statut", "nouvelle")
      .order("cree_le")
      .limit(VISIBLES),
    headers(),
    monProfil(),
    supabase.rpc("est_proprietaire"),
  ]);
  if (error) return <p className="rounded-[20px] bg-danger-fond px-5 py-4 text-danger">Lecture impossible : {error.message}</p>;
  const equipe = data ?? [];
  const jamais = new Set((comptes ?? []).map((m) => m.email));
  // Un appelant devenu responsable garde sa cagnotte : elle doit rester facile à ouvrir.
  const avecClients = new Set((contrats ?? []).map((c) => c.appelant_email.toLowerCase()));
  const origine = `${h.get("x-forwarded-proto") ?? "https"}://${h.get("x-forwarded-host") ?? h.get("host")}`;
  const lundi = lundiDeParis();
  const appelants: Membre[] = await Promise.all(
    equipe
      .filter((m) => m.role !== "admin")
      .map(async (m) => {
        const { count: appels } = await supabase
          .from("appels")
          .select("id", { count: "exact", head: true })
          .ilike("auteur_email", m.email)
          .gte("cree_le", lundi);
        const nom = m.nom || m.email;
        return {
          email: m.email,
          nom,
          stagiaire: m.role === "stagiaire",
          zone: m.zone,
          fin: m.fin_contrat,
          actif: m.actif,
          connexion: messageConnexion(nom, m.email, origine),
          ...etatDe(m, appels ?? 0, jamais.has(m.email)),
        };
      }),
  );
  const responsables: Responsable[] = equipe
    .filter((m) => m.role === "admin")
    .map((m) => ({
      email: m.email,
      nom: m.nom || m.email,
      actif: m.actif,
      moi: m.email === moi?.email,
      cagnotte: !avecClients.has(m.email) ? null : m.email === moi?.email ? "/gains" : `/equipe/${encodeURIComponent(m.email)}`,
      ...(!m.actif ? COUPE : jamais.has(m.email) ? JAMAIS : !m.proprietaire && !m.acces_complet ? LIMITE : { etat: "Actif", ton: "" as const }),
    }));
  const actifs = appelants.filter((m) => m.actif && !m.stagiaire).length;
  const stagiaires = appelants.filter((m) => m.actif && m.stagiaire).length;
  const n = count ?? 0;
  return (
    <>
      <TeteEquipe proprietaire={proprio === true} titre={compter(actifs, stagiaires)} />
      <div className="flex flex-wrap items-start gap-5">
        <div className="flex min-w-0 flex-[999_1_560px] flex-col gap-5">
          <Personnes appelants={appelants} responsables={responsables} emailBranche={emailBranche()} proprietaire={proprio === true} />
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

function compter(appelants: number, stagiaires: number) {
  const s = (n: number, mot: string) => (n ? `${n} ${mot}${n > 1 ? "s" : ""}` : null);
  const qui = [s(appelants, "appelant"), s(stagiaires, "stagiaire")].filter(Boolean).join(" et ");
  return qui ? `${qui} dans l'équipe` : "Personne dans l'équipe pour l'instant";
}

const COUPE = { etat: "Accès coupé", ton: "rouge" } as const;
const LIMITE = { etat: "Accès limité", ton: "ambre" } as const;
const JAMAIS = { etat: "Jamais connecté", ton: "ambre" } as const;

// Ce que dit la pastille : l'accès coupé, le contrat terminé, le compte jamais ouvert, la fin de contrat qui approche, puis l'activité.
function etatDe(
  m: { role: string; actif: boolean; fin_contrat: string | null; cree_le: string },
  appels: number,
  jamais: boolean,
): Pick<Membre, "etat" | "ton"> {
  if (!m.actif) return COUPE;
  const contrat = m.role === "stagiaire" ? "Stage" : "Contrat";
  const jours = m.fin_contrat ? Math.round((Date.parse(m.fin_contrat) - Date.parse(jourDeParis())) / 86_400_000) : null;
  if (jours !== null && jours < 0) return { etat: `${contrat} terminé`, ton: "rouge" };
  if (jamais) return JAMAIS;
  if (jours !== null && jours <= 14) {
    return { etat: jours === 0 ? `${contrat} fini aujourd'hui` : `${contrat} fini dans ${jours} jour${jours > 1 ? "s" : ""}`, ton: "ambre" };
  }
  if (!appels && Date.now() - Date.parse(m.cree_le) < 7 * 86_400_000) return { etat: `Arrivée ${jourParle(m.cree_le)}`, ton: "" };
  return { etat: `${appels} appel${appels > 1 ? "s" : ""} cette semaine`, ton: "" };
}
