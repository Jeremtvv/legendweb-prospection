"use client";

import { useActionState } from "react";
import { ajouterMembre, type EtatAjout } from "./actions";

const CHAMP = "rounded-lg border border-neutral-300 bg-transparent px-3 py-2 text-sm";

export function FormulaireAjout() {
  const [etat, action, enCours] = useActionState<EtatAjout, FormData>(ajouterMembre, { statut: "vide" });
  return (
    <form action={action} className="mt-4 grid gap-3 sm:grid-cols-2 sm:items-end xl:grid-cols-[1fr_1fr_1fr_auto_auto]">
      <label className="flex flex-col gap-1 text-sm">
        Prénom
        <input name="nom" required className={CHAMP} placeholder="Paul" />
      </label>
      <label className="flex flex-col gap-1 text-sm">
        Email
        <input name="email" type="email" required className={CHAMP} placeholder="paul@exemple.fr" />
      </label>
      <label className="flex flex-col gap-1 text-sm">
        Zone attribuée
        <input name="zone" className={CHAMP} placeholder="Bordeaux" />
      </label>
      <label className="flex flex-col gap-1 text-sm">
        Rôle
        <select name="role" className={CHAMP} defaultValue="appelant">
          <option value="appelant">Appelant</option>
          <option value="admin">Admin</option>
        </select>
      </label>
      <button
        type="submit"
        disabled={enCours}
        className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-800 disabled:opacity-50"
      >
        {enCours ? "Ajout…" : "Ajouter"}
      </button>
      {etat.statut === "erreur" && <p className="text-sm text-red-700 sm:col-span-2 xl:col-span-5">{etat.message}</p>}
      {etat.statut === "ok" && (
        <p className="rounded-lg bg-green-50 px-4 py-3 text-sm text-green-800 sm:col-span-2 xl:col-span-5">
          {etat.email} est ajouté. Dis-lui d&apos;aller sur le site, de cliquer sur « Première connexion », de taper
          son email puis de choisir son mot de passe avec le lien reçu.
        </p>
      )}
    </form>
  );
}
