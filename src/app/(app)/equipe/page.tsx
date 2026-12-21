import Link from "next/link";
import { Suspense } from "react";
import { Squelette } from "@/components/squelette";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { DemandesEnAttente } from "@/components/demandes";
import { type Demande, type Plan } from "@/lib/commissions";
import { jourDeParis } from "@/lib/heure";
import { enregistrerPalier, enregistrerPlan, modifierMembre } from "./actions";
import { FormulaireAjout } from "./formulaire";

type Membre = { email: string; nom: string; role: string; zone: string | null; fin_contrat: string | null; actif: boolean; cree_le: string };

const ECHECS: Record<string, string> = {
  membre: "Le changement n'a pas pu être enregistré. Réessaie.",
  plan: "Le plan n'a pas pu être enregistré. Réessaie.",
  palier: "Le palier n'a pas été enregistré : indique un nombre de clients et un bonus.",
  palier_double: "Il y a déjà un palier pour ce nombre de clients : modifie celui qui existe.",
};

async function Echec({ searchParams }: Pick<PageProps<"/equipe">, "searchParams">) {
  const { echec } = await searchParams;
  const message = typeof echec === "string" ? ECHECS[echec] : undefined;
  if (!message) return null;
  return (
    <p role="alert" className="mt-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-800">
      {message}
    </p>
  );
}

export default function EquipePage({ searchParams }: PageProps<"/equipe">) {
  return (
    <div className="flex flex-1 flex-col">
      <main className="mx-auto w-full max-w-5xl flex-1 p-6 md:p-10">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-semibold">Équipe</h1>
          <div className="flex flex-wrap gap-2">
            <Link href="/equipe/candidatures" className="rounded-lg border border-neutral-300 px-3 py-2 text-sm hover:bg-neutral-50">
              Candidatures
            </Link>
            <Link href="/equipe/apercu" className="rounded-lg border border-neutral-300 px-3 py-2 text-sm hover:bg-neutral-50">
              Voir comme un appelant
            </Link>
          </div>
        </div>
        <p className="mt-1 text-neutral-600">
          Les responsables voient tout. Un appelant ne voit que ses recherches, ses prospects et ses appels.
        </p>
        <Suspense>
          <Echec searchParams={searchParams} />
        </Suspense>
        <Suspense>
          <Demandes />
        </Suspense>
        <section className="mt-8 rounded-2xl border border-neutral-200 p-5">
          <h2 className="font-semibold">Ajouter quelqu&apos;un</h2>
          <FormulaireAjout />
        </section>
        <Suspense fallback={<Squelette className="mt-8" />}>
          <Liste />
          <Plans />
          <Paliers />
        </Suspense>
      </main>
    </div>
  );
}

async function Liste() {
  await connection();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("equipe")
    .select("email, nom, role, zone, fin_contrat, actif, cree_le")
    .order("role")
    .order("nom");
  if (error) {
    return <p className="mt-8 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-800">Lecture impossible : {error.message}</p>;
  }
  const membres = (data ?? []) as Membre[];
  return (
    <div className="mt-8 overflow-x-auto">
      <table className="w-full text-left text-sm">
        <thead className="text-neutral-500">
          <tr>
            <th className="py-2 pr-4 font-medium">Nom</th>
            <th className="py-2 pr-4 font-medium">Rôle</th>
            <th className="py-2 pr-4 font-medium">Zone</th>
            <th className="py-2 pr-4 font-medium">Fin de contrat</th>
            <th className="py-2 pr-4 font-medium">Accès</th>
          </tr>
        </thead>
        <tbody>
          {membres.map((m) => (
            <tr key={m.email} className={`border-t border-neutral-200 ${m.actif ? "" : "opacity-50"}`}>
              <td className="py-3 pr-4">
                {m.role === "appelant" ? (
                  <Link href={`/equipe/${encodeURIComponent(m.email)}`} className="font-medium hover:underline">
                    {m.nom}
                  </Link>
                ) : (
                  <span className="font-medium">{m.nom}</span>
                )}
                <span className="block text-xs text-neutral-500">{m.email}</span>
              </td>
              <td className="py-3 pr-4">{m.role === "admin" ? "Responsable" : "Appelant"}</td>
              <td className="py-3 pr-4">
                {m.role === "appelant" ? (
                  <form action={modifierMembre} className="flex gap-2">
                    <input type="hidden" name="email" value={m.email} />
                    <input
                      name="zone"
                      defaultValue={m.zone ?? ""}
                      placeholder="Aucune"
                      className="w-36 rounded-lg border border-neutral-300 bg-transparent px-2 py-1"
                    />
                    <button type="submit" className="rounded-lg border border-neutral-300 px-2 py-1 hover:bg-neutral-50">
                      OK
                    </button>
                  </form>
                ) : (
                  <span className="text-neutral-500">Tout</span>
                )}
              </td>
              <td className="py-3 pr-4">
                {m.role === "appelant" ? (
                  <form action={modifierMembre} className="flex gap-2">
                    <input type="hidden" name="email" value={m.email} />
                    <input
                      type="date"
                      name="fin_contrat"
                      aria-label={`Fin de contrat de ${m.nom}`}
                      defaultValue={m.fin_contrat ?? ""}
                      className="rounded-lg border border-neutral-300 bg-transparent px-2 py-1"
                    />
                    <button type="submit" className="rounded-lg border border-neutral-300 px-2 py-1 hover:bg-neutral-50">
                      OK
                    </button>
                  </form>
                ) : (
                  <span className="text-neutral-500">Aucune</span>
                )}
                {finContrat(m.fin_contrat)}
              </td>
              <td className="py-3 pr-4">
                {m.role === "appelant" ? (
                  <form action={modifierMembre}>
                    <input type="hidden" name="email" value={m.email} />
                    <input type="hidden" name="actif" value={String(!m.actif)} />
                    <button type="submit" className="rounded-lg border border-neutral-300 px-3 py-1 hover:bg-neutral-50">
                      {m.actif ? "Désactiver" : "Réactiver"}
                    </button>
                  </form>
                ) : (
                  <span className="text-neutral-500">Actif</span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-3 text-sm text-neutral-500">
        Après sa fin de contrat, un appelant ne peut plus appeler ni chercher, mais il garde sa cagnotte pour être payé. S&apos;il
        continue, change la date. « Désactiver » lui retire tout accès, cagnotte comprise.
      </p>
    </div>
  );
}

// Prévenir avant la fin d'un contrat court : il faut en signer un nouveau pour continuer.
function finContrat(fin: string | null) {
  if (!fin) return null;
  const jours = Math.round((Date.parse(fin) - Date.parse(jourDeParis())) / 86_400_000);
  if (jours > 14) return null;
  return (
    <span className={`mt-1 block text-xs ${jours < 0 ? "text-red-700" : "text-amber-700"}`}>
      {jours < 0 ? "Contrat terminé" : jours === 0 ? "Se termine aujourd'hui" : `Se termine dans ${jours} jour${jours > 1 ? "s" : ""}`}
    </span>
  );
}

const GRILLE = "grid grid-cols-[minmax(8rem,1fr)_7rem_7rem_7rem_6.5rem] items-center gap-3";
const CASE = "w-full rounded-lg border border-neutral-300 bg-transparent px-2 py-1";

function Euros({ name, valeur }: { name: string; valeur?: number }) {
  return (
    <span className="relative">
      <input name={name} defaultValue={valeur ?? ""} inputMode="decimal" className={`${CASE} pr-6 text-right`} />
      <span className="pointer-events-none absolute top-1/2 right-2 -translate-y-1/2 text-neutral-500">€</span>
    </span>
  );
}

// Les plans d'abonnement et la commission de l'appelant sur chacun.
async function Plans() {
  await connection();
  const supabase = await createClient();
  const { data } = await supabase.from("plans").select("*").order("ordre");
  const plans = (data ?? []) as Plan[];
  return (
    <section className="mt-10 rounded-2xl border border-neutral-200 p-5">
      <h2 className="font-semibold">Plans et commissions</h2>
      <p className="mt-1 text-sm text-neutral-500">
        L&apos;appelant touche la commission du 1er mois 14 jours après la signature, puis la commission mensuelle
        tant que le client reste abonné (12 mois garantis par client, puis seulement s&apos;il travaille encore avec vous). Un changement ici ne touche pas les clients déjà signés.
      </p>
      <div className="mt-4 overflow-x-auto">
        <div className="min-w-[40rem] text-sm">
          <div className={`${GRILLE} pb-2 text-neutral-500`}>
            <span>Plan</span>
            <span>Prix par mois</span>
            <span>1er mois</span>
            <span>Ensuite, par mois</span>
            <span />
          </div>
          {[...plans, null].map((p) => (
            <form key={p?.id ?? "nouveau"} action={enregistrerPlan} className={`${GRILLE} border-t border-neutral-200 py-2`}>
              {p && <input type="hidden" name="id" value={p.id} />}
              <input name="nom" defaultValue={p?.nom ?? ""} placeholder="Nouveau plan" className={CASE} />
              <Euros name="prix_mensuel" valeur={p?.prix_mensuel} />
              <Euros name="commission_premier_mois" valeur={p?.commission_premier_mois} />
              <Euros name="commission_mensuelle" valeur={p?.commission_mensuelle} />
              <button type="submit" className="rounded-lg border border-neutral-300 px-3 py-1 hover:bg-neutral-50">
                {p ? "Enregistrer" : "Ajouter"}
              </button>
            </form>
          ))}
        </div>
      </div>
    </section>
  );
}

async function Demandes() {
  await connection();
  const supabase = await createClient();
  const [{ data }, { data: equipe }] = await Promise.all([
    supabase.from("demandes_versement").select("*").eq("statut", "en_attente").order("cree_le"),
    supabase.from("equipe").select("email, nom"),
  ]);
  const demandes = (data ?? []) as Demande[];
  if (demandes.length === 0) return null;
  const noms = new Map((equipe ?? []).map((m) => [m.email.toLowerCase(), m.nom as string]));
  return (
    <section className="mt-8 rounded-2xl border border-amber-300 p-5">
      <h2 className="font-semibold">Versements à faire ({demandes.length})</h2>
      <p className="mt-1 text-sm text-neutral-500">Fais le virement depuis ta banque, puis clique « Virement fait ».</p>
      <DemandesEnAttente demandes={demandes} avecNom={noms} />
    </section>
  );
}

const GRILLE_PALIERS = "grid grid-cols-[8rem_8rem_auto_auto] items-center gap-3";

// Bonus par paliers : réglables à tout moment ; un bonus déjà obtenu ne change pas.
async function Paliers() {
  await connection();
  const supabase = await createClient();
  const { data } = await supabase.from("paliers").select("id, clients, bonus").order("clients");
  const paliers = data ?? [];
  return (
    <section className="mt-10 rounded-2xl border border-neutral-200 p-5">
      <h2 className="font-semibold">Bonus par paliers</h2>
      <p className="mt-1 text-sm text-neutral-500">
        Quand un appelant atteint le nombre de clients validés (signés, passés les 14 jours), le bonus tombe une seule
        fois dans sa cagnotte. Vous pouvez les augmenter quand l&apos;entreprise grandit : les bonus déjà obtenus ne
        changent pas.
      </p>
      <div className="mt-4 overflow-x-auto text-sm">
        <div className={`${GRILLE_PALIERS} pb-2 text-neutral-500`}>
          <span>Clients validés</span>
          <span>Bonus</span>
          <span />
          <span />
        </div>
        {[...paliers, null].map((p) => (
          <form key={p?.id ?? "nouveau"} action={enregistrerPalier} className={`${GRILLE_PALIERS} border-t border-neutral-200 py-2`}>
            {p && <input type="hidden" name="id" value={p.id} />}
            <input name="clients" defaultValue={p?.clients ?? ""} inputMode="numeric" placeholder="Ex. 10" className={CASE} />
            <Euros name="bonus" valeur={p?.bonus} />
            <button type="submit" className="rounded-lg border border-neutral-300 px-3 py-1 hover:bg-neutral-50">
              {p ? "Enregistrer" : "Ajouter"}
            </button>
            {p ? (
              <button type="submit" name="supprimer" value="1" className="text-neutral-500 hover:underline">
                Supprimer
              </button>
            ) : (
              <span />
            )}
          </form>
        ))}
      </div>
    </section>
  );
}
