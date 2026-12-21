"use client";

import { useActionState } from "react";
import { demanderVersement, enregistrerFacturation, type EtatDemande, type EtatFacturation, type Saisie } from "./actions";

const CHAMP = "rounded-lg border border-neutral-300 bg-transparent px-3 py-2 text-sm";

export function DemandeVersement({ disponible }: { disponible: number }) {
  const [etat, action, enCours] = useActionState<EtatDemande, FormData>(demanderVersement, { statut: "vide" });
  return (
    <form action={action} className="flex flex-wrap items-end gap-3">
      <label className="flex flex-col gap-1 text-sm">
        Montant à retirer (€)
        <input
          name="montant"
          inputMode="decimal"
          defaultValue={disponible > 0 ? String(disponible).replace(".", ",") : ""}
          className="w-36 rounded-lg border border-neutral-300 bg-transparent px-3 py-2"
        />
      </label>
      <button
        type="submit"
        disabled={enCours || disponible <= 0}
        className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-800 disabled:opacity-50"
      >
        {enCours ? "Envoi…" : "Demander un versement"}
      </button>
      {etat.statut === "erreur" && <p className="w-full text-sm text-red-700">{etat.message}</p>}
      {etat.statut === "ok" && (
        <p className="w-full rounded-lg bg-green-50 px-4 py-3 text-sm text-green-800">
          Demande envoyée, facture n° {etat.numero} prête ci-dessous. Le virement arrive dès que Legend Web l&apos;a fait.
        </p>
      )}
    </form>
  );
}

export function FormulaireFacturation({ f, lectureSeule }: { f: Saisie | null; lectureSeule: boolean }) {
  const [etat, action, enCours] = useActionState<EtatFacturation, FormData>(enregistrerFacturation, { statut: "vide" });
  // Après une erreur, on garde ce que la personne a tapé.
  const v = etat.statut === "erreur" ? etat.saisie : f;
  return (
    <form action={action}>
      <fieldset disabled={lectureSeule} className="mt-4 grid gap-3 sm:grid-cols-2">
        <label className="flex flex-col gap-1 text-sm">
          Nom et prénom (ou nom de l&apos;entreprise)
          <input name="nom_legal" defaultValue={v?.nom_legal ?? ""} className={CHAMP} />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          SIRET (14 chiffres)
          <input name="siret" defaultValue={v?.siret ?? ""} inputMode="numeric" className={CHAMP} />
        </label>
        <label className="flex flex-col gap-1 text-sm sm:col-span-2">
          Adresse
          <input name="adresse" defaultValue={v?.adresse ?? ""} className={CHAMP} />
        </label>
        <label className="flex flex-col gap-1 text-sm sm:col-span-2">
          IBAN (pour recevoir les virements)
          <input name="iban" defaultValue={v?.iban ?? ""} className={CHAMP} />
        </label>
        <div className="flex flex-wrap items-center gap-4 sm:col-span-2">
          <button
            type="submit"
            disabled={enCours}
            className="rounded-lg border border-neutral-300 px-4 py-2 text-sm hover:bg-neutral-50 disabled:opacity-50"
          >
            {enCours ? "Enregistrement…" : "Enregistrer"}
          </button>
          {etat.statut === "ok" && !enCours && <p className="text-sm text-green-700">Enregistré.</p>}
          {etat.statut === "erreur" && <p role="alert" className="text-sm text-red-700">{etat.message}</p>}
        </div>
      </fieldset>
    </form>
  );
}
