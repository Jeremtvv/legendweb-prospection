import { notFound } from "next/navigation";
import { Suspense } from "react";
import { connection } from "next/server";
import { type Demande, dateFr, eur } from "@/lib/commissions";
import { monProfil } from "@/lib/profil";
import { nomPropre } from "@/lib/recherches";
import { createClient } from "@/lib/supabase/server";
import { BoutonImprimer } from "./imprimer";

// Facture de l'appelant (auto-entrepreneur) à Legend Web, à imprimer ou enregistrer en PDF.
export default function FacturePage(props: PageProps<"/factures/[id]">) {
  return (
    <Suspense>
      <Facture params={props.params} />
    </Suspense>
  );
}

async function Facture({ params }: Pick<PageProps<"/factures/[id]">, "params">) {
  await connection();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const supabase = await createClient();
  const { data } = await supabase.from("demandes_versement").select("*").eq("id", id).maybeSingle();
  if (!data) notFound();
  const { facture: f, statut, appelant_email } = data as Demande;
  const admin = (await monProfil())?.role === "admin";

  return (
    <div className="mx-auto my-8 w-full max-w-3xl rounded-xl p-10 print:my-0" style={{ background: "#fff", color: "#111" }}>
      <div className="mb-8 flex justify-between print:hidden">
        <a href={admin ? `/equipe/${encodeURIComponent(appelant_email)}` : "/gains"} className="text-sm underline" style={{ color: "#555" }}>
          ← Retour
        </a>
        <BoutonImprimer />
      </div>
      <div className="flex justify-between gap-8">
        <div className="text-sm leading-relaxed">
          <p className="text-base font-semibold">{f.emetteur.nom} (EI)</p>
          <p>Entrepreneur individuel</p>
          <p>{f.emetteur.adresse}</p>
          <p>SIRET : {f.emetteur.siret}</p>
          <p>{f.emetteur.email}</p>
        </div>
        <div className="text-right">
          <p className="text-2xl font-semibold">Facture</p>
          <p className="text-sm">N° {f.numero}</p>
          <p className="text-sm">Date : {dateFr(f.date)}</p>
        </div>
      </div>
      <div className="mt-10 text-sm">
        <p style={{ color: "#555" }}>Facturé à</p>
        <p className="font-semibold">{f.client}</p>
        {f.client_adresse && <p>{f.client_adresse}</p>}
        {f.client_siren && <p>SIREN : {f.client_siren}</p>}
      </div>
      <table className="mt-10 w-full text-left text-sm">
        <thead>
          <tr style={{ borderBottom: "1px solid #111" }}>
            <th className="py-2 font-semibold">Désignation</th>
            <th className="py-2 text-right font-semibold">Montant</th>
          </tr>
        </thead>
        <tbody>
          <tr style={{ borderBottom: "1px solid #999" }}>
            <td className="py-3">{f.libelle}</td>
            <td className="py-3 text-right">{eur(f.montant)}</td>
          </tr>
        </tbody>
      </table>
      <div className="mt-4 flex justify-end">
        <p className="text-lg font-semibold">Total à payer : {eur(f.montant)}</p>
      </div>
      {f.detail && f.detail.length > 0 && (
        <div className="mt-8 text-xs" style={{ color: "#444" }}>
          <p className="font-semibold">
            Pour information : commissions gagnées depuis le début, au {dateFr(f.date)}, retraits déjà faits compris
          </p>
          <ul className="mt-1">
            {f.detail.map((l, i) => (
              <li key={i} className="flex justify-between gap-4">
                <span>
                  {nomPropre(l.client)} ({l.plan})
                </span>
                <span>{eur(Number(l.acquis))}</span>
              </li>
            ))}
            {Number(f.bonus) > 0 && (
              <li className="flex justify-between gap-4">
                <span>Bonus</span>
                <span>{eur(Number(f.bonus))}</span>
              </li>
            )}
          </ul>
        </div>
      )}
      <div className="mt-10 space-y-1 text-xs" style={{ color: "#444" }}>
        <p>Nature de l&apos;opération : prestation de services.</p>
        <p>TVA non applicable, article 293 B du CGI.</p>
        <p>Paiement par virement à réception. IBAN : {f.emetteur.iban}</p>
        <p>
          En cas de retard de paiement, pénalités au taux de 3 fois le taux d&apos;intérêt légal et indemnité forfaitaire
          de 40 € pour frais de recouvrement.
        </p>
        {statut === "payee" && <p className="pt-2 font-semibold" style={{ color: "#166534" }}>Payée.</p>}
      </div>
    </div>
  );
}
