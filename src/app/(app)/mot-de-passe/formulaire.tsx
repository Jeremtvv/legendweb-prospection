"use client";

import Link from "next/link";
import { useActionState } from "react";
import { type EtatMotDePasse, changerMotDePasse } from "./actions";

const ETAT_INITIAL: EtatMotDePasse = { statut: "vide" };
const CHAMP = "rounded-lg border border-neutral-300 px-3 py-2 outline-none focus:border-neutral-900";

export function FormulaireMotDePasse() {
  const [etat, action, enCours] = useActionState(changerMotDePasse, ETAT_INITIAL);
  if (etat.statut === "ok") {
    return (
      <div className="mt-6 rounded-lg bg-green-50 px-4 py-3 text-sm text-green-800">
        Mot de passe enregistré. La prochaine fois, connecte-toi avec ton email et ce mot de passe.{" "}
        <Link href="/tableau-de-bord" className="font-medium underline">
          Aller à l&apos;accueil
        </Link>
      </div>
    );
  }
  return (
    <form action={action} className="mt-6 flex flex-col gap-3">
      <label className="flex flex-col gap-1 text-sm font-medium">
        Nouveau mot de passe (8 caractères au moins)
        <input name="mot_de_passe" type="password" required minLength={8} autoComplete="new-password" className={CHAMP} />
      </label>
      <label className="flex flex-col gap-1 text-sm font-medium">
        Le même, encore une fois
        <input name="confirmation" type="password" required minLength={8} autoComplete="new-password" className={CHAMP} />
      </label>
      <button
        type="submit"
        disabled={enCours}
        className="rounded-lg bg-neutral-900 px-4 py-2 font-medium text-white disabled:opacity-50"
      >
        {enCours ? "Enregistrement…" : "Enregistrer mon mot de passe"}
      </button>
      {etat.statut === "erreur" && (
        <p className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-800">{etat.message}</p>
      )}
    </form>
  );
}
