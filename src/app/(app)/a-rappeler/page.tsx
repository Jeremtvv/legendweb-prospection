import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { Avis } from "@/components/avis";
import { LigneEtapes } from "@/components/ligne";
import { Squelette } from "@/components/squelette";
import { jourOuvreDans } from "@/lib/creneaux";
import { type Registre, personneADemander } from "@/lib/fiche";
import { heureDeParis, heureParlee, jourDeParis, jourParle } from "@/lib/heure";
import { monProfil } from "@/lib/profil";
import { STATUTS_CHAUDS, STATUTS_PROSPECT, nomPropre } from "@/lib/recherches";
import { ETAPES_COURTES, rangRelais, type Relais } from "@/lib/relais";
import { createClient } from "@/lib/supabase/server";
import { type Rappel, Semaine } from "./semaine";

// Les prospects à rappeler, à part de la pile des nouveaux : ceux qui ont dit oui, les rappels promis
// et les « pas de réponse » à retenter, rangés par jour.
export default function ARappelerPage() {
  return (
    <div className="flex flex-1 flex-col">
      <main className="page">
        <Suspense fallback={<Squelette className="" />}>
          <Contenu />
        </Suspense>
        <Avis />
      </main>
    </div>
  );
}

type Ligne = {
  id: string;
  nom: string | null;
  ville: string | null;
  statut: string;
  prochain_appel: string | null;
  essais_sans_reponse: number;
  registre: Registre | null;
};

const majuscule = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

async function Contenu() {
  await connection();
  const supabase = await createClient();
  const profil = await monProfil();
  const admin = profil?.role === "admin";
  let requete = supabase
    .from("prospects")
    .select("id, nom, ville, statut, prochain_appel, essais_sans_reponse, registre:donnees->registre")
    .in("statut", ["a_rappeler", "pas_de_reponse", ...STATUTS_CHAUDS])
    .eq("canal", "telephone")
    .order("prochain_appel", { ascending: true, nullsFirst: true })
    .limit(300);
  // Un admin voit tout : ici, seulement les siens et ceux que personne ne suit.
  if (admin) requete = requete.or(`reserve_a.is.null,reserve_a.eq."${profil.email}"`);
  const [{ data, error }, { data: transmis }] = await Promise.all([
    requete,
    admin
      ? Promise.resolve({ data: [] })
      : supabase.from("relais").select("*, prospects(nom)").order("maj_le", { ascending: false }).limit(50),
  ]);
  if (error) return <p className="rounded-[20px] bg-danger-fond px-5 py-4 text-danger">Tes rappels n&apos;ont pas pu être lus : {error.message}</p>;
  const lignes = (data ?? []) as unknown as Ligne[];
  const { data: appels } = lignes.length
    ? await supabase
        .from("appels")
        .select("prospect_id, note, cree_le")
        .in("prospect_id", lignes.map((l) => l.id))
        .neq("note", "")
        .order("cree_le", { ascending: false })
        .limit(600)
    : { data: [] };
  const notes = new Map<string, string>();
  for (const a of appels ?? []) if (a.note && !notes.has(a.prospect_id)) notes.set(a.prospect_id, a.note);

  // Aujourd'hui, puis les quatre jours ouvrés suivants. Un samedi ou un jour férié passe au jour ouvré d'après.
  const maintenant = new Date();
  const cles = [jourDeParis(maintenant), ...[1, 2, 3, 4].map((n) => jourOuvreDans(n).slice(0, 10))];
  const noms = cles.map((c, i) => (i === 0 ? "Aujourd'hui" : majuscule(jourParle(`${c}T12:00:00Z`))));

  const rappels: Rappel[] = lignes.map((l) => {
    const cle = l.prochain_appel ? jourDeParis(new Date(l.prochain_appel)) : cles[0];
    const trouve = cles.findIndex((c) => cle <= c);
    const jour = trouve === -1 ? cles.length : trouve;
    const chaud = STATUTS_CHAUDS.includes(l.statut);
    const heure = l.prochain_appel ? heureParlee(l.prochain_appel) : null;
    const personne = personneADemander(l.registre);
    const entreprise = [nomPropre(l.nom) || "Entreprise", l.ville && nomPropre(l.ville)].filter(Boolean).join(", ");
    const suivant = jour < cles.length - 1 ? cles[jour + 1] : null;
    const essai =
      l.essais_sans_reponse >= 3 ? "Dernier essai" : `${l.essais_sans_reponse + 1}${l.essais_sans_reponse === 0 ? "er" : "e"} essai sur 3`;
    return {
      id: l.id,
      groupe: chaud ? "chaud" : l.statut === "a_rappeler" ? "promis" : "muet",
      jour,
      quand:
        !heure || !l.prochain_appel
          ? "Quand tu veux"
          : cle < cles[0]
            ? `Prévu ${jourParle(l.prochain_appel, maintenant)}`
            : cle === cles[jour]
              ? heure
              : majuscule(`${jourParle(l.prochain_appel, maintenant)}, ${heure}`),
      nom: personne ?? (nomPropre(l.nom) || "Entreprise"),
      detail: personne ? entreprise : l.ville ? nomPropre(l.ville) : "",
      note: chaud ? (notes.get(l.id) ?? `${STATUTS_PROSPECT[l.statut]}.`) : l.statut === "pas_de_reponse" ? essai : (notes.get(l.id) ?? null),
      plusTard: suivant
        ? {
            le: `${suivant}T${l.prochain_appel && cle >= cles[0] ? heureLocale(l.prochain_appel) : "10:00"}`,
            jour: `reporté à ${jourParle(heureDeParis(`${suivant}T10:00`)!, maintenant)}`,
          }
        : null,
    };
  });
  const nb = rappels.filter((r) => r.jour === 0).length;
  const suivis = (transmis ?? []) as Relais[];

  return (
    <>
      <Semaine
        titre={
          nb === 0
            ? "Personne à rappeler aujourd'hui"
            : nb === 1
              ? "1 personne attend ton appel"
              : `${nb} personnes attendent ton appel`
        }
        jours={noms}
        rappels={rappels}
      />
      {suivis.length > 0 && (
        <section className="carte flex flex-col gap-2">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2>Transmis à Kylian et Jerem</h2>
            <Link href="/a-conclure" className="bouton-lien">
              Tout voir
            </Link>
          </div>
          {suivis.slice(0, 5).map((r) => (
            <div key={r.id} className="flex flex-wrap items-center gap-x-8 gap-y-3 pt-4 pb-1">
              <span className="flex flex-[1_1_260px] flex-col gap-0.5">
                <Link href={`/prospects/${r.prospect_id}`} className="text-[17px] font-semibold hover:underline">
                  {nomPropre(r.prospects?.nom) || "Entreprise"}
                </Link>
                <span className="text-[15px] text-doux">{phrase(r, maintenant)}</span>
              </span>
              {r.etape !== "perdu" && (
                <div className="min-w-0 flex-[2_1_300px]">
                  <LigneEtapes etapes={ETAPES_COURTES} rang={rangRelais(r.etape)} />
                </div>
              )}
            </div>
          ))}
        </section>
      )}
    </>
  );
}

const heureLocale = (iso: string) =>
  new Date(iso).toLocaleTimeString("fr-FR", { timeZone: "Europe/Paris", hour: "2-digit", minute: "2-digit" });

function phrase(r: Relais, maintenant: Date) {
  if (r.etape === "signe") return `Signé ${jourParle(r.maj_le, maintenant)}, bravo`;
  if (r.etape === "perdu") return `Finalement, c'est non (${jourParle(r.maj_le, maintenant)})`;
  if (r.etape === "conclu") return "D'accord sur le principe, signature en attente";
  return `Transmis ${jourParle(r.cree_le, maintenant)}, ils le rappellent bientôt`;
}
