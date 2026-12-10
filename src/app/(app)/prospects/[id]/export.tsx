import { headers } from "next/headers";
import { BoutonCopier } from "@/components/bouton-copier";
import { champsExport, chargerExports, texteExport } from "@/lib/export";
import { createClient } from "@/lib/supabase/server";

// Bloc « Saisir dans Legend Web » d'un prospect devenu client.
export async function ExportClient({ prospectId }: { prospectId: string }) {
  const supabase = await createClient();
  const [exporte] = await chargerExports(supabase, prospectId);
  if (!exporte) return null;
  const h = await headers();
  const origine = `${h.get("x-forwarded-proto") ?? "https"}://${h.get("host")}`;
  const champs = champsExport(exporte.prospect, exporte.origine, `${origine}/prospects/${prospectId}`);

  return (
    <section className="mt-6 rounded-2xl border border-emerald-300 bg-emerald-50/40 p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">Saisir dans Legend Web</h2>
          <p className="mt-1 text-sm text-neutral-600">
            Ce prospect est devenu client : voici ce qu&apos;il faut pour créer son compte et son site dans Legend Web.
          </p>
        </div>
        <div className="flex gap-2">
          <BoutonCopier texte={texteExport(champs)} libelle="Copier la fiche" />
          <a
            href={`/clients/export?id=${prospectId}`}
            className="rounded-lg border border-neutral-300 px-3 py-1.5 text-sm hover:bg-neutral-50"
          >
            Télécharger (CSV)
          </a>
        </div>
      </div>
      <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-6 gap-y-1.5 text-sm">
        {champs.map(([k, v]) => (
          <div key={k} className="contents">
            <dt className="text-neutral-500">{k}</dt>
            <dd className="break-words">{v || <span className="text-neutral-400">—</span>}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
