import Link from "next/link";
import { virementFait } from "@/app/(app)/equipe/actions";
import { type Demande, dateFr, eur } from "@/lib/commissions";

// Demandes de versement en attente, côté admins : faire le virement, puis « Virement fait ».
export function DemandesEnAttente({ demandes, avecNom }: { demandes: Demande[]; avecNom?: Map<string, string> }) {
  if (demandes.length === 0) return <p className="mt-3 text-sm text-neutral-500">Aucune demande en attente.</p>;
  return (
    <ul className="mt-3 divide-y divide-neutral-200 text-sm">
      {demandes.map((d) => (
        <li key={d.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
          <span>
            <span className="font-medium">{eur(Number(d.montant))}</span>
            {avecNom && (
              <Link href={`/equipe/${encodeURIComponent(d.appelant_email)}`} className="hover:underline">
                {" "}
                pour {avecNom.get(d.appelant_email.toLowerCase()) ?? d.appelant_email}
              </Link>
            )}
            <span className="block text-xs text-neutral-500">
              Demandé le {dateFr(d.cree_le)} · IBAN {d.facture.emetteur.iban}
            </span>
          </span>
          <span className="flex items-center gap-3">
            <Link href={`/factures/${d.id}`} className="underline">
              Facture {d.numero}
            </Link>
            <form action={virementFait}>
              <input type="hidden" name="id" value={d.id} />
              <button type="submit" className="rounded-lg bg-emerald-700 px-3 py-1.5 font-medium text-white hover:bg-emerald-800">
                Virement fait
              </button>
            </form>
          </span>
        </li>
      ))}
    </ul>
  );
}
