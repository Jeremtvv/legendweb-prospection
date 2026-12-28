"use client";

import { useActionState, useState } from "react";
import { Icone } from "@/components/icones";
import { ChoixDate } from "@/components/choix-date";
import { type EtatRelais, changerDate, transmettreProspect } from "./actions";

const CHAMP = "champ font-normal";

// L'appelant transmet son prospect chaud : la note en trois parties évite d'avoir à s'appeler.
// resume : la note du dernier appel, pour ne pas la retaper.
export function FormulaireRelais({ prospectId, resume = "" }: { prospectId: string; resume?: string }) {
  const [etat, action, enCours] = useActionState<EtatRelais, FormData>(
    (e, f) => transmettreProspect(prospectId, e, f),
    { statut: "vide" },
  );
  if (etat.statut === "ok") {
    return <p className="text-[17px]">Transmis. Les responsables prennent la suite, et le prospect reste à ton nom.</p>;
  }
  return (
    <form action={action} className="flex flex-col gap-5">
      <fieldset className="flex flex-wrap gap-2.5">
        <legend className="mb-2 text-[17px] font-semibold">Où en est-il ?</legend>
        {[
          ["chaud", "Il est partant"],
          ["a_negocier", "Il reste à convaincre"],
        ].map(([v, texte]) => (
          <label key={v} className="b flex min-h-12 cursor-pointer items-center gap-2.5 rounded-2xl border-[1.5px] border-current/40 px-4 text-base font-medium has-checked:border-current" style={{ borderRadius: 16 }}>
            <input type="radio" name="chaleur" value={v} defaultChecked={v === "chaud"} className="size-4 accent-current!" />
            {texte}
          </label>
        ))}
      </fieldset>
      <label className="flex flex-col gap-2 text-[17px] font-semibold">
        Pourquoi ça l&apos;intéresse ?
        <textarea name="pourquoi" rows={2} required placeholder="Il veut plus de chantiers dans sa ville, son site sort mal sur Google…" className={CHAMP} />
      </label>
      <label className="flex flex-col gap-2 text-[17px] font-semibold">
        Ce qui s&apos;est dit
        <textarea name="resume" rows={2} required defaultValue={resume} placeholder="Son prénom, ses questions, ses objections…" className={CHAMP} />
      </label>
      <label className="flex flex-col gap-2 text-[17px] font-semibold">
        Ce qui est convenu
        <textarea name="convenu" rows={2} required placeholder="Il a lancé son audit, il attend votre appel jeudi après-midi…" className={CHAMP} />
      </label>
      <label className="flex flex-col gap-2 text-[17px] font-semibold sm:w-80">
        Quand le rappeler ? (facultatif)
        <input type="datetime-local" name="creneau" className={CHAMP} />
      </label>
      {etat.statut === "erreur" && (
        <p role="alert" className="rounded-2xl bg-danger-fond px-4 py-3 text-base text-danger">
          {etat.message}
        </p>
      )}
      <button type="submit" disabled={enCours} className="bouton min-h-[60px]! self-start">
        {enCours ? "Envoi…" : "Transmettre aux responsables"}
        <Icone nom="droite" taille={20} />
      </button>
    </form>
  );
}

// Déplacer le prochain appel sans noter de nouvel appel.
export function ChangerDate({ prospectId }: { prospectId: string }) {
  const [le, setLe] = useState("");
  const [ouvert, setOuvert] = useState(false);
  const [etat, action, enCours] = useActionState<EtatRelais, FormData>(
    async (e, f) => {
      const r = await changerDate(prospectId, e, f);
      if (r.statut === "ok") setOuvert(false);
      return r;
    },
    { statut: "vide" },
  );
  if (!ouvert) {
    return (
      <button type="button" onClick={() => setOuvert(true)} className="bouton-lien">
        Changer la date
      </button>
    );
  }
  return (
    <form action={action} className="entre mt-3 flex flex-col gap-4 rounded-[20px] bg-fond p-5">
      <ChoixDate nom="le" libelle="Nouvelle date" valeur={le} changer={setLe} />
      <div className="flex gap-3">
        <button
          type="submit"
          disabled={enCours}
          className="bouton-2"
        >
          {enCours ? "Enregistrement…" : "Enregistrer la date"}
        </button>
        <button type="button" onClick={() => setOuvert(false)} className="bouton-lien">
          Fermer
        </button>
      </div>
      {etat.statut === "erreur" && <p className="text-base text-danger">{etat.message}</p>}
    </form>
  );
}
