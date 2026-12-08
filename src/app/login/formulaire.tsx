"use client";

import { useActionState } from "react";
import { envoyerLien, type EtatConnexion } from "./actions";

const ETAT_INITIAL: EtatConnexion = { statut: "vide" };

export function FormulaireConnexion() {
  const [etat, action, enCours] = useActionState(envoyerLien, ETAT_INITIAL);

  if (etat.statut === "envoye") {
    return (
      <p className="mt-6 rounded-lg bg-green-50 px-4 py-3 text-sm text-green-800">
        Lien envoyé à <strong>{etat.email}</strong>. Ouvre l&apos;email et clique
        sur le lien, depuis ce même navigateur.
      </p>
    );
  }

  return (
    <form action={action} className="mt-6 flex flex-col gap-3">
      <label htmlFor="email" className="text-sm font-medium">
        Ton adresse email
      </label>
      <input
        id="email"
        name="email"
        type="email"
        required
        autoComplete="email"
        className="rounded-lg border border-neutral-300 px-3 py-2 outline-none focus:border-neutral-900"
      />
      <button
        type="submit"
        disabled={enCours}
        className="rounded-lg bg-neutral-900 px-4 py-2 font-medium text-white disabled:opacity-50"
      >
        {enCours ? "Envoi…" : "Recevoir mon lien de connexion"}
      </button>
      {etat.statut === "erreur" && (
        <p className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-800">
          {etat.message}
        </p>
      )}
    </form>
  );
}
