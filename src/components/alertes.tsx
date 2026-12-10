import Link from "next/link";
import { alerteFaite } from "@/app/(app)/prospects/[id]/actions";
import { monProfil } from "@/lib/profil";
import { dateCourte, nomPropre } from "@/lib/recherches";
import { createClient } from "@/lib/supabase/server";

// Les alertes « rappeler le … » de la personne connectée : échues d'abord, puis les prochaines.
export async function MesAlertes({ titre = true }: { titre?: boolean }) {
  const profil = await monProfil();
  if (!profil) return null;
  const supabase = await createClient();
  const { data } = await supabase
    .from("alertes")
    .select("id, le, note, prospect_id, prospects(nom, telephone)")
    .ilike("email", profil.email)
    .is("faite_le", null)
    .order("le")
    .limit(30);
  const alertes = (data ?? []) as unknown as {
    id: string;
    le: string;
    note: string | null;
    prospect_id: string;
    prospects: { nom: string | null; telephone: string | null } | null;
  }[];
  if (alertes.length === 0) return null;
  const maintenant = new Date().toISOString();
  return (
    <section className="mt-6 rounded-2xl border border-amber-300 p-5">
      {titre && <h2 className="font-semibold">Mes alertes de rappel</h2>}
      <ul className="mt-3 divide-y divide-neutral-200 text-sm">
        {alertes.map((a) => (
          <li key={a.id} className="flex flex-wrap items-center justify-between gap-3 py-2.5">
            <span>
              <Link href={`/prospects/${a.prospect_id}`} className="font-medium hover:underline">
                {nomPropre(a.prospects?.nom) || "Prospect"}
              </Link>
              <span className={a.le <= maintenant ? " font-medium text-amber-700" : " text-neutral-500"}>
                {" "}· {a.le <= maintenant ? "c'est le moment" : "prévu le"} ({dateCourte(a.le)})
              </span>
              {a.note && <span className="block text-neutral-600">{a.note}</span>}
            </span>
            <form action={alerteFaite}>
              <input type="hidden" name="id" value={a.id} />
              <button type="submit" className="rounded-lg border border-neutral-300 px-3 py-1 hover:bg-neutral-50">
                Fait
              </button>
            </form>
          </li>
        ))}
      </ul>
    </section>
  );
}
