import Link from "next/link";
import { virementFait } from "@/app/(app)/equipe/actions";
import { BoutonConfirme } from "@/components/avis";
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
            <BoutonConfirme
              action={virementFait.bind(null, d.id)}
              libelle="Virement fait"
              titre={`Noter le virement de ${eur(Number(d.montant))} comme fait ?`}
              oui="Oui, il est fait"
              className="rounded-lg bg-emerald-700 px-3 py-1.5 font-medium text-white hover:bg-emerald-800"
            >
              <p>Fais-le seulement si le virement est vraiment parti de ta banque : le site ne l&apos;envoie pas.</p>
            </BoutonConfirme>
          </span>
        </li>
      ))}
    </ul>
  );
}
