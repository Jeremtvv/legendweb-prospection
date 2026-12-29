"use client";

import { useActionState, useState, type FormEvent } from "react";
import { Icone } from "@/components/icones";
import type { Profil } from "@/lib/profil";
import { ajouterMembre, type EtatAjout } from "./actions";

const CHAMP = "champ w-full border-encre! bg-[#e1f4cd]! text-encre!";
const ETIQUETTE = "flex min-w-0 flex-[1_1_200px] flex-col gap-2 text-base font-semibold";
const memeEmail = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

// Le titre de la page et son bouton : le formulaire glisse dessous.
export function TeteEquipe({ titre, proprietaire }: { titre: string; proprietaire: boolean }) {
  const [ouvert, setOuvert] = useState(false);
  return (
    <div className="flex flex-col">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-4">
        <h1>{titre}</h1>
        <button type="button" aria-expanded={ouvert} onClick={() => setOuvert(!ouvert)} className="bouton min-h-14!">
          <Icone nom={ouvert ? "croix" : "plus"} taille={20} />
          {ouvert ? "Fermer" : "Ajouter quelqu'un"}
        </button>
      </div>
      <div className="tiroir" data-ouvert={ouvert} inert={!ouvert}>
        <div>
          <div className="pt-6">
            <FormulaireAjout proprietaire={proprietaire} />
          </div>
        </div>
      </div>
    </div>
  );
}

function FormulaireAjout({ proprietaire }: { proprietaire: boolean }) {
  const [etat, action, enCours] = useActionState<EtatAjout, FormData>(ajouterMembre, { statut: "vide" });
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<Profil["role"]>("appelant");
  const [confirmer, setConfirmer] = useState(false);
  const [retape, setRetape] = useState("");

  // Après un ajout réussi, on repart d'un formulaire vide, rôle Appelant.
  const [etatVu, setEtatVu] = useState(etat);
  if (etat !== etatVu) {
    setEtatVu(etat);
    if (etat.statut === "ok") {
      setEmail("");
      setRole("appelant");
      setConfirmer(false);
      setRetape("");
    }
  }

  // On demande une confirmation avant d'ajouter un responsable.
  function avantEnvoi(e: FormEvent<HTMLFormElement>) {
    if (role === "admin" && !confirmer) {
      e.preventDefault();
      if (e.currentTarget.reportValidity()) setConfirmer(true);
    }
  }

  return (
    <form
      action={action}
      onSubmit={avantEnvoi}
      className="flex flex-wrap items-end gap-3 rounded-[28px] bg-vert px-7 py-6 text-encre"
    >
      <label className={ETIQUETTE}>
        Prénom
        <input name="nom" required className={CHAMP} placeholder="Paul" />
      </label>
      <label className={ETIQUETTE}>
        Email
        <input
          name="email"
          type="email"
          required
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            setConfirmer(false);
            setRetape("");
          }}
          className={CHAMP}
          placeholder="paul@exemple.fr"
        />
      </label>
      <label className={ETIQUETTE}>
        Zone
        <input name="zone" className={CHAMP} placeholder="Bordeaux" />
      </label>
      {role !== "admin" && (
        <label className={ETIQUETTE}>
          {role === "stagiaire" ? "Fin de stage" : "Fin de contrat"}
          <input name="fin_contrat" type="date" className={CHAMP} style={{ colorScheme: "light" }} />
        </label>
      )}
      <label className={ETIQUETTE}>
        Rôle
        <select
          name="role"
          className={`${CHAMP} `}
          value={role}
          onChange={(e) => {
            setRole(e.target.value as Profil["role"]);
            setConfirmer(false);
            setRetape("");
          }}
        >
          <option value="appelant">Appelant</option>
          <option value="stagiaire">Stagiaire</option>
          {proprietaire && <option value="admin">Responsable</option>}
        </select>
      </label>
      {!confirmer && (
        <button
          type="submit"
          disabled={enCours}
          className="bouton bg-encre! text-vert!"
        >
          {enCours ? "Un instant…" : "Ajouter à l'équipe"}
        </button>
      )}

      {role === "stagiaire" && (
        <p className="w-full text-base font-medium">
          Un stagiaire cherche des entreprises, appelle et transmet, et tu lui donnes des missions. Il ne voit ni cagnotte, ni
          commission, et ne peut pas noter une signature.
        </p>
      )}
      {role === "admin" && !confirmer && (
        <p className="w-full text-base font-medium">
          Un nouveau responsable a seulement les accès d&apos;un appelant, tant que Jérémy ou Kylian ne lui en ouvre pas plus. Pour
          un appelant, laisse « Appelant ».
        </p>
      )}

      {confirmer && (
        <div className="entre w-full rounded-[22px] bg-encre p-6 text-base text-clair">
          <p className="font-semibold">Es-tu sûr de vouloir ajouter {email.trim() || "cette personne"} comme responsable ?</p>
          <p className="mt-1 text-doux">
            Au début, elle aura seulement les accès d&apos;un appelant : ni l&apos;argent, ni l&apos;équipe, ni les emails. Pour
            confirmer, retape son email.
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <input
              name="confirmation_admin"
              value={retape}
              onChange={(e) => setRetape(e.target.value)}
              autoComplete="off"
              autoFocus
              placeholder="Son email, à retaper"
              className="champ min-w-0 flex-[1_1_240px]"
            />
            <button
              type="submit"
              disabled={enCours || !memeEmail(retape, email)}
              className="bouton bg-danger! disabled:opacity-40"
            >
              {enCours ? "Ajout…" : "Oui, l'ajouter comme responsable"}
            </button>
            <button
              type="button"
              onClick={() => {
                setConfirmer(false);
                setRetape("");
              }}
              className="bouton-2"
            >
              Annuler
            </button>
          </div>
        </div>
      )}

      {etat.statut === "erreur" && <p role="alert" className="w-full rounded-2xl bg-danger-fond px-5 py-4 text-base text-danger">{etat.message}</p>}
      {etat.statut === "ok" && (
        <p role="status" className="entre w-full rounded-2xl bg-encre px-5 py-4 text-base text-clair">
          {etat.email} est ajouté{etat.role === "admin" ? " comme responsable" : etat.role === "stagiaire" ? " comme stagiaire" : ""}. Dis-lui d&apos;aller sur le site, de cliquer sur
          « Première fois, ou mot de passe oublié », de taper son email puis de choisir son mot de passe avec le lien reçu.
        </p>
      )}
    </form>
  );
}
