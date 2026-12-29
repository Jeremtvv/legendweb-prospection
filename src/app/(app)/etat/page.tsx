import { Suspense } from "react";
import { Squelette } from "@/components/squelette";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { BoutonsEtat } from "./boutons";

// Au-delà de ce délai sans signal, le worker est considéré comme arrêté.
const VIVANT_MS = 90_000;

const LIBELLES: Record<string, string> = {
  en_attente: "En attente",
  en_cours: "En cours",
  terminee: "Terminée",
  echouee: "Échouée",
  annulee: "Annulée",
};

export default function EtatPage() {
  return (
    <div className="flex flex-1 flex-col">
      <main className="page-texte max-w-[860px]">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold">État</h1>
            <p className="mt-1 text-neutral-600">
              Le worker fait les tâches en arrière-plan. Page mise à jour toutes les 5 secondes.
            </p>
          </div>
          <BoutonsEtat />
        </div>
        <Suspense fallback={<Squelette className="mt-8" />}>
          <Contenu />
        </Suspense>
      </main>
    </div>
  );
}

function estVivant(vuLe: string) {
  return Date.now() - new Date(vuLe).getTime() < VIVANT_MS;
}

function heure(iso: string | null) {
  if (!iso) return "—";
  return new Intl.DateTimeFormat("fr-FR", {
    dateStyle: "short",
    timeStyle: "medium",
    timeZone: "Europe/Paris",
  }).format(new Date(iso));
}

async function Contenu() {
  await connection();
  const supabase = await createClient();
  const [workers, taches] = await Promise.all([
    supabase.from("workers").select("nom, vu_le, infos").order("vu_le", { ascending: false }).limit(5),
    supabase
      .from("taches")
      .select("id, type, statut, progression, resultat, erreur, prise_par, cree_le, terminee_le")
      .order("id", { ascending: false })
      .limit(10),
  ]);

  if (workers.error || taches.error) {
    return (
      <p className="mt-8 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-800">
        Lecture impossible : {(workers.error ?? taches.error)?.message}
      </p>
    );
  }

  const vivants = (workers.data ?? []).filter((w) => estVivant(w.vu_le));

  return (
    <>
      <section className="mt-8">
        <h2 className="font-semibold">Worker</h2>
        <div className="mt-3 flex items-center gap-3 rounded-lg bg-neutral-50 px-4 py-3">
          <span
            className={`h-3 w-3 shrink-0 rounded-full ${vivants.length ? "bg-green-500" : "bg-red-500"}`}
          />
          <span className="text-sm">
            {vivants.length
              ? `En vie : ${vivants.map((w) => w.nom).join(", ")} (dernier signal ${heure(vivants[0].vu_le)})`
              : workers.data?.length
                ? `Arrêté. Dernier signal ${heure(workers.data[0].vu_le)} (${workers.data[0].nom}).`
                : "Aucun worker n'a encore donné signe de vie."}
          </span>
        </div>
      </section>

      <section className="mt-8">
        <h2 className="font-semibold">Dernières tâches</h2>
        {taches.data?.length ? (
          <div className="mt-3 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="text-neutral-500">
              <tr>
                <th className="py-2 pr-4 font-medium">N°</th>
                <th className="py-2 pr-4 font-medium">Type</th>
                <th className="py-2 pr-4 font-medium">Statut</th>
                <th className="py-2 pr-4 font-medium">Créée</th>
                <th className="py-2 font-medium">Détail</th>
              </tr>
            </thead>
            <tbody>
              {taches.data.map((t) => (
                <tr key={t.id} className="border-t border-neutral-200 align-top">
                  <td className="py-2 pr-4">{t.id}</td>
                  <td className="py-2 pr-4">{t.type}</td>
                  <td className="py-2 pr-4 whitespace-nowrap">{LIBELLES[t.statut] ?? t.statut}</td>
                  <td className="py-2 pr-4 whitespace-nowrap">{heure(t.cree_le)}</td>
                  <td className="py-2 text-neutral-600">
                    {t.statut === "terminee"
                      ? `${(t.resultat as { message?: string } | null)?.message ?? "OK"} (${heure(t.terminee_le)})`
                      : t.statut === "en_cours"
                        ? `${(t.progression as { etape?: string } | null)?.etape ?? "En cours"} — ${t.prise_par ?? ""}`
                        : (t.erreur ?? "")}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
        ) : (
          <p className="mt-3 text-sm text-neutral-500">Aucune tâche pour l&apos;instant.</p>
        )}
      </section>
    </>
  );
}
