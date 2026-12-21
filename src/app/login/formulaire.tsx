"use client";

import { useActionState, useState } from "react";
import { type EtatConnexion, envoyerLien, seConnecter } from "./actions";

const ETAT_INITIAL: EtatConnexion = { statut: "vide" };
const CHAMP = "rounded-lg border border-neutral-300 px-3 py-2 outline-none focus:border-neutral-900";
const BOUTON = "rounded-lg bg-neutral-900 px-4 py-2 font-medium text-white disabled:opacity-50";

export function FormulaireConnexion() {
  const [mode, setMode] = useState<"mot_de_passe" | "lien">("mot_de_passe");
  return mode === "mot_de_passe" ? (
    <ConnexionMotDePasse versLien={() => setMode("lien")} />
  ) : (
    <DemandeLien versMotDePasse={() => setMode("mot_de_passe")} />
  );
}

function ConnexionMotDePasse({ versLien }: { versLien: () => void }) {
  const [etat, action, enCours] = useActionState(seConnecter, ETAT_INITIAL);
  return (
    <form action={action} className="mt-6 flex flex-col gap-3">
      <label className="flex flex-col gap-1 text-sm font-medium">
        Email
        <input
          name="email"
          type="email"
          required
          autoComplete="email"
          defaultValue={etat.statut === "erreur" ? etat.email : undefined}
          className={CHAMP}
        />
      </label>
      <label className="flex flex-col gap-1 text-sm font-medium">
        Mot de passe
        <input name="mot_de_passe" type="password" required autoComplete="current-password" className={CHAMP} />
      </label>
      <button type="button" onClick={versLien} className="-mt-1 self-end text-sm text-neutral-600 underline hover:text-neutral-900">
        Mot de passe oublié ?
      </button>
      <button type="submit" disabled={enCours} className={BOUTON}>
        {enCours ? "Connexion…" : "Se connecter"}
      </button>
      {etat.statut === "erreur" && (
        <p className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-800">{etat.message}</p>
      )}
      <button type="button" onClick={versLien} className="text-left text-sm text-neutral-600 underline">
        Première connexion : choisir mon mot de passe
      </button>
    </form>
  );
}

function DemandeLien({ versMotDePasse }: { versMotDePasse: () => void }) {
  const [etat, action, enCours] = useActionState(envoyerLien, ETAT_INITIAL);
  if (etat.statut === "envoye") {
    return (
      <p className="mt-6 rounded-lg bg-green-50 px-4 py-3 text-sm text-green-800">
        Lien envoyé à <strong>{etat.email}</strong>. Ouvre l&apos;email depuis ce même navigateur : le lien
        t&apos;amène sur la page où tu choisis ton mot de passe.
      </p>
    );
  }
  return (
    <form action={action} className="mt-6 flex flex-col gap-3">
      <p className="text-sm text-neutral-600">
        Mot de passe oublié ou première connexion : tu reçois un email avec un lien pour choisir ton mot de passe.
        Ensuite, plus besoin d&apos;email.
      </p>
      <label className="flex flex-col gap-1 text-sm font-medium">
        Email
        <input
          name="email"
          type="email"
          required
          autoComplete="email"
          defaultValue={etat.statut === "erreur" ? etat.email : undefined}
          className={CHAMP}
        />
      </label>
      <button type="submit" disabled={enCours} className={BOUTON}>
        {enCours ? "Envoi…" : "Recevoir le lien"}
      </button>
      {etat.statut === "erreur" && (
        <p className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-800">{etat.message}</p>
      )}
      <button type="button" onClick={versMotDePasse} className="text-left text-sm text-neutral-600 underline">
        J&apos;ai déjà un mot de passe
      </button>
    </form>
  );
}
