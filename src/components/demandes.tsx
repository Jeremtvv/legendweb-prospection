import Link from "next/link";
import { virementFait } from "@/app/(app)/equipe/actions";
import { BoutonConfirme } from "@/components/avis";
import { BoutonCopier } from "@/components/bouton-copier";
import { type Demande, eur, eurCourt } from "@/lib/commissions";
import { jourParle } from "@/lib/heure";

// Demandes de versement en attente, côté admins : faire le virement depuis sa banque, puis le noter.
// La première, la plus ancienne, est en vert : c'est elle qu'on fait maintenant.
export function DemandesEnAttente({ demandes, avecNom }: { demandes: Demande[]; avecNom?: Map<string, string> }) {
  return (
    <div className="grid grid-cols-[repeat(auto-fit,minmax(min(440px,100%),1fr))] gap-5">
      {demandes.map((d, i) => {
        const vert = i === 0;
        const montant = Number(d.montant);
        const nom = avecNom?.get(d.appelant_email.toLowerCase()) ?? d.facture.emetteur.nom ?? d.appelant_email;
        return (
          <section
            key={d.id}
            aria-label={`Virement de ${nom}`}
            className={`entre flex min-w-0 flex-col gap-5 rounded-[32px] p-[clamp(24px,3vw,36px)] lg:min-h-[380px] ${vert ? "carte-verte" : "bg-carte"}`}
          >
            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
              {avecNom ? (
                <Link href={`/equipe/${encodeURIComponent(d.appelant_email)}`} className="text-xl font-semibold hover:underline">
                  {nom}
                </Link>
              ) : (
                <span className="text-xl font-semibold">Demandé {jourParle(d.cree_le)}</span>
              )}
              <Link href={`/factures/${d.id}`} className={`text-base underline underline-offset-4 ${vert ? "" : "text-doux!"}`}>
                Facture {d.numero}
              </Link>
            </div>
            <p className="chiffre text-[clamp(64px,9vw,112px)]!">{eurCourt(montant)}</p>
            <div className="mt-auto flex flex-col gap-4">
              <p className={`text-lg ${vert ? "text-encre-douce" : "text-doux"}`}>
                Demandé {jourParle(d.cree_le)}. Envoie {eur(montant)} depuis ta banque, puis reviens ici.
              </p>
              <div className={`flex flex-wrap items-center justify-between gap-2 rounded-2xl border-[1.5px] py-1.5 pr-1.5 pl-4 ${vert ? "border-encre" : "border-bord"}`}>
                <span className="text-[17px] break-all tabular-nums">{d.facture.emetteur.iban}</span>
                <BoutonCopier texte={d.facture.emetteur.iban.replace(/\s/g, "")} libelle="Copier l'IBAN" />
              </div>
              <BoutonConfirme
                action={virementFait.bind(null, d.id)}
                libelle="Le virement est parti"
                titre={`Noter le virement de ${eur(montant)} comme fait ?`}
                oui="Oui, il est parti"
                className={`self-start min-h-[60px]! text-lg! ${vert ? "bouton" : "bouton-2"}`}
              >
                <p>Fais-le seulement si le virement est vraiment parti de ta banque : le site ne l&apos;envoie pas.</p>
              </BoutonConfirme>
            </div>
          </section>
        );
      })}
    </div>
  );
}
