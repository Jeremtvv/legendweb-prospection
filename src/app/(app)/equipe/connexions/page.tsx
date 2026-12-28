import { Suspense } from "react";
import { connection } from "next/server";
import { OngletsEquipe } from "@/components/onglets-equipe";
import { Rafraichir } from "@/components/rafraichir";
import { Squelette } from "@/components/squelette";
import { eurCourt } from "@/lib/commissions";
import { type Connexion, dureeParlee, enLigne, libelleAction, minutes, totalMinutes } from "@/lib/connexions";
import { heureDeParis, heureParlee, jourDeParis, jourParle, lundiDeParis } from "@/lib/heure";
import { nomPropre } from "@/lib/recherches";
import { createClient } from "@/lib/supabase/server";
import { ListeConnexions, type Personne } from "./liste";

export default function ConnexionsPage() {
  return (
    <div className="flex flex-1 flex-col">
      <main className="page">
        <OngletsEquipe ici="/equipe/connexions" />
        <h1>Connexions</h1>
        <Suspense fallback={<Squelette className="" />}>
          <Contenu />
        </Suspense>
        <p className="text-[15px] leading-normal text-doux">
          L&apos;équipe est prévenue que ses connexions et ses actions importantes sont enregistrées, et signalées aux
          responsables sur Discord.
        </p>
      </main>
    </div>
  );
}

const SEMAINE = 7 * 86_400_000;
const ACTIONS_LUES = 30;
// Les noms du registre sont en capitales : on les écrit comme ailleurs sur le site.
const AVEC_ENTREPRISE = ["prospect_transmis", "contrat_signe", "contrat_resilie"];

type Action = { id: number; action: string; cible: string | null; montant: number | null; cree_le: string };

async function Contenu() {
  await connection();
  const supabase = await createClient();
  const { data: equipe, error } = await supabase.from("equipe").select("email, nom, actif").order("nom");
  if (error) return <Erreur message={error.message} />;

  const lus = await Promise.all(
    (equipe ?? []).map(async (m) => {
      const [c, a] = await Promise.all([
        supabase.from("connexions").select("debut, vu_le").eq("email", m.email).order("debut", { ascending: false }).limit(300),
        supabase.from("journal").select("id, action, cible, montant, cree_le").eq("email", m.email).order("cree_le", { ascending: false }).limit(ACTIONS_LUES),
      ]);
      return { ...m, erreur: c.error ?? a.error, connexions: (c.data ?? []) as Connexion[], actions: (a.data ?? []) as Action[] };
    }),
  );
  const rate = lus.find((m) => m.erreur);
  if (rate?.erreur) return <Erreur message={rate.erreur.message} />;

  const maintenant = new Date().getTime();
  const minuit = heureDeParis(`${jourDeParis()}T00:00`)!;
  const lundi = lundiDeParis();
  const personnes: Personne[] = lus
    // Un accès coupé reste visible tant qu'il lui reste des connexions ou des actions enregistrées.
    .filter((m) => m.actif || m.connexions.length || m.actions.length)
    .map((m) => ({ ...m, la: enLigne(m.connexions[0], maintenant) }))
    .sort((a, b) => Number(b.la) - Number(a.la) || (b.connexions[0]?.debut ?? "").localeCompare(a.connexions[0]?.debut ?? ""))
    .map((m) => {
      const derniere = m.connexions[0];
      // Les sept derniers jours ; à défaut, la toute dernière.
      const recentes = m.connexions.filter((c, i) => i === 0 || maintenant - Date.parse(c.debut) < SEMAINE);
      return {
        email: m.email,
        nom: m.nom ?? m.email,
        enLigne: m.la,
        vu: m.la ? "En ligne" : derniere ? `${jour(derniere.debut)}, ${heureParlee(derniere.debut)}` : "Jamais",
        aujourdhui: dureeParlee(totalMinutes(m.connexions, minuit)),
        semaine: dureeParlee(totalMinutes(m.connexions, lundi)),
        passages: recentes.map((c, i) => ({
          cle: c.debut,
          jour: jour(c.debut),
          heures: `${heureParlee(c.debut)} à ${i === 0 && m.la ? "maintenant" : heureParlee(c.vu_le)}`,
          duree: dureeParlee(minutes(c)),
        })),
        actions: m.actions.map((a) => ({
          cle: String(a.id),
          quand: `${jour(a.cree_le)}, ${heureParlee(a.cree_le)}`,
          quoi: libelleAction(a.action),
          detail: [a.montant != null && eurCourt(Number(a.montant)), AVEC_ENTREPRISE.includes(a.action) ? nomPropre(a.cible) : a.cible].filter(Boolean).join(", "),
        })),
      };
    });

  return (
    <>
      <ListeConnexions personnes={personnes} />
      <Rafraichir actif ms={60_000} />
    </>
  );
}

const jour = (iso: string) => {
  const j = jourParle(iso);
  return j[0].toUpperCase() + j.slice(1);
};

function Erreur({ message }: { message: string }) {
  return <p className="rounded-[20px] bg-danger-fond px-5 py-4 text-danger">Lecture impossible : {message}</p>;
}
