"use client";

import Link from "next/link";
import { useActionState } from "react";
import { ChampMotDePasse } from "@/components/champ-mot-de-passe";
import { type EtatMotDePasse, changerMotDePasse } from "./actions";

const ETAT_INITIAL: EtatMotDePasse = { statut: "vide" };

export function FormulaireMotDePasse() {
  const [etat, action, enCours] = useActionState(changerMotDePasse, ETAT_INITIAL);
  if (etat.statut === "ok") {
    return (
      <div role="status" className="entre flex flex-col items-start gap-5">
        <p className="text-xl font-semibold">C&apos;est enregistré. {etat.reconnexion ? "Connecte-toi" : "La prochaine fois, connecte-toi"} avec ce mot de passe.</p>
        <Link href={etat.reconnexion ? "/login" : "/tableau-de-bord"} className="bouton min-h-[60px]!">
          {etat.reconnexion ? "Me connecter" : "Aller à l'accueil"}
        </Link>
      </div>
    );
  }
  return (
    <form action={action} className="flex flex-col gap-5">
      <ChampMotDePasse libelle="Nouveau mot de passe (8 caractères au moins)" name="mot_de_passe" minLength={8} autoComplete="new-password" />
      <ChampMotDePasse libelle="Le même, encore une fois" name="confirmation" minLength={8} autoComplete="new-password" />
      {etat.statut === "erreur" && (
        <p role="alert" className="entre rounded-2xl bg-danger-fond px-5 py-4 text-[17px] text-danger">
          {etat.message}
        </p>
      )}
      <button type="submit" disabled={enCours} className="bouton min-h-[68px]! rounded-[20px]! text-xl!">
        {enCours ? "Un instant…" : "Enregistrer mon mot de passe"}
      </button>
    </form>
  );
}
