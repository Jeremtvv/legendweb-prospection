import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { Entete } from "@/components/entete";
import { createClient } from "@/lib/supabase/server";
import { type Plan } from "@/lib/commissions";
import { enregistrerPlan, modifierMembre } from "./actions";
import { FormulaireAjout } from "./formulaire";

type Membre = { email: string; nom: string; role: string; zone: string | null; actif: boolean; cree_le: string };

export default function EquipePage() {
  return (
    <div className="flex flex-1 flex-col">
      <Entete />
      <main className="mx-auto w-full max-w-5xl flex-1 p-6 md:p-10">
        <h1 className="text-2xl font-semibold">Équipe</h1>
        <p className="mt-1 text-neutral-600">
          Les admins voient tout. Un appelant ne voit que ses recherches, ses prospects et ses appels.
        </p>
        <section className="mt-8 rounded-2xl border border-neutral-200 p-5">
          <h2 className="font-semibold">Ajouter quelqu&apos;un</h2>
          <FormulaireAjout />
        </section>
        <Suspense fallback={<p className="mt-8 text-neutral-500">Chargement…</p>}>
          <Liste />
          <Plans />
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
    .select("email, nom, role, zone, actif, cree_le")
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
              <td className="py-3 pr-4">{m.role === "admin" ? "Admin" : "Appelant"}</td>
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
    </div>
  );
}

const PETIT = "w-24 rounded-lg border border-neutral-300 bg-transparent px-2 py-1";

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
        tant que le client reste abonné. Un changement ici ne touche pas les clients déjà signés.
      </p>
      <div className="mt-4 overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="text-neutral-500">
            <tr>
              <th className="py-2 pr-3 font-medium">Plan</th>
              <th className="py-2 pr-3 font-medium">Prix / mois (€)</th>
              <th className="py-2 pr-3 font-medium">1er mois (€)</th>
              <th className="py-2 pr-3 font-medium">Ensuite / mois (€)</th>
              <th className="py-2 font-medium" />
            </tr>
          </thead>
          <tbody>
            {[...plans, null].map((p) => (
              <tr key={p?.id ?? "nouveau"} className="border-t border-neutral-200">
                <td colSpan={5} className="py-2">
                  <form action={enregistrerPlan} className="flex flex-wrap items-center gap-3">
                    {p && <input type="hidden" name="id" value={p.id} />}
                    <input name="nom" defaultValue={p?.nom ?? ""} placeholder="Nouveau plan" className="w-36 rounded-lg border border-neutral-300 bg-transparent px-2 py-1" />
                    <input name="prix_mensuel" defaultValue={p?.prix_mensuel ?? ""} inputMode="decimal" className={PETIT} />
                    <input name="commission_premier_mois" defaultValue={p?.commission_premier_mois ?? ""} inputMode="decimal" className={PETIT} />
                    <input name="commission_mensuelle" defaultValue={p?.commission_mensuelle ?? ""} inputMode="decimal" className={PETIT} />
                    <button type="submit" className="rounded-lg border border-neutral-300 px-3 py-1 hover:bg-neutral-50">
                      {p ? "Enregistrer" : "Ajouter"}
                    </button>
                  </form>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
