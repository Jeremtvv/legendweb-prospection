"use client";

import { useActionState } from "react";
import { enregistrerFacturation, type EtatFacturation, type Saisie } from "./actions";

const CHAMP = "champ font-normal";

export function FormulaireFacturation({ f, lectureSeule }: { f: Saisie | null; lectureSeule: boolean }) {
  const [etat, action, enCours] = useActionState<EtatFacturation, FormData>(enregistrerFacturation, { statut: "vide" });
  // Après une erreur, on garde ce que la personne a tapé.
  const v = etat.statut === "erreur" ? etat.saisie : f;
  return (
    <form action={action}>
      <fieldset disabled={lectureSeule} className="mt-5 grid gap-5 sm:grid-cols-2">
        <label className="flex flex-col gap-2 text-base font-medium">
          Nom et prénom (ou nom de l&apos;entreprise)
          <input name="nom_legal" defaultValue={v?.nom_legal ?? ""} className={CHAMP} />
        </label>
        <label className="flex flex-col gap-2 text-base font-medium">
          SIRET (14 chiffres)
          <input name="siret" defaultValue={v?.siret ?? ""} inputMode="numeric" className={CHAMP} />
        </label>
        <label className="flex flex-col gap-2 text-base font-medium sm:col-span-2">
          Adresse
          <input name="adresse" defaultValue={v?.adresse ?? ""} className={CHAMP} />
        </label>
        <label className="flex flex-col gap-2 text-base font-medium sm:col-span-2">
          IBAN (pour recevoir les virements)
          <input name="iban" defaultValue={v?.iban ?? ""} className={CHAMP} />
        </label>
        <div className="flex flex-wrap items-center gap-4 sm:col-span-2">
          <button
            type="submit"
            disabled={enCours}
            className="bouton-2"
          >
            {enCours ? "Enregistrement…" : "Enregistrer"}
          </button>
          {etat.statut === "ok" && !enCours && <p className="entre text-base text-vert">Enregistré.</p>}
          {etat.statut === "erreur" && <p role="alert" className="text-base text-danger">{etat.message}</p>}
        </div>
      </fieldset>
    </form>
  );
}
