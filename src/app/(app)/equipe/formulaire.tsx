"use client";

import { useActionState, useState, type FormEvent } from "react";
import { ajouterMembre, type EtatAjout } from "./actions";

const CHAMP = "rounded-lg border border-neutral-300 bg-transparent px-3 py-2 text-sm";
const memeEmail = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

export function FormulaireAjout() {
  const [etat, action, enCours] = useActionState<EtatAjout, FormData>(ajouterMembre, { statut: "vide" });
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<"appelant" | "admin">("appelant");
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

  // Un admin voit et modifie tout : on demande une confirmation avant de l'ajouter.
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
      className="mt-4 grid gap-3 sm:grid-cols-2 sm:items-end xl:grid-cols-3"
    >
      <label className="flex flex-col gap-1 text-sm">
        Prénom
        <input name="nom" required className={CHAMP} placeholder="Paul" />
      </label>
      <label className="flex flex-col gap-1 text-sm">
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
      <label className="flex flex-col gap-1 text-sm">
        Zone attribuée
        <input name="zone" className={CHAMP} placeholder="Bordeaux" />
      </label>
      {role === "appelant" && (
        <label className="flex flex-col gap-1 text-sm">
          Fin de contrat
          <input name="fin_contrat" type="date" className={CHAMP} />
        </label>
      )}
      <label className="flex flex-col gap-1 text-sm">
        Rôle
        <select
          name="role"
          className={`${CHAMP} ${role === "admin" ? "border-red-500 text-red-400" : ""}`}
          value={role}
          onChange={(e) => {
            setRole(e.target.value === "admin" ? "admin" : "appelant");
            setConfirmer(false);
            setRetape("");
          }}
        >
          <option value="appelant">Appelant</option>
          <option value="admin">Responsable</option>
        </select>
      </label>
      {!confirmer && (
        <button
          type="submit"
          disabled={enCours}
          className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-800 disabled:opacity-50"
        >
          {enCours ? "Ajout…" : "Ajouter"}
        </button>
      )}

      {role === "admin" && !confirmer && (
        <p className="text-sm text-red-400 sm:col-span-2 xl:col-span-3">
          Attention : un responsable voit et modifie tout (équipe, commissions, clients, versements). Pour un appelant, laisse
          « Appelant ».
        </p>
      )}

      {confirmer && (
        <div className="rounded-xl border border-red-500/60 bg-red-500/10 p-4 text-sm sm:col-span-2 xl:col-span-3">
          <p className="font-semibold">Es-tu sûr de vouloir ajouter {email.trim() || "cette personne"} comme responsable ?</p>
          <p className="mt-1 text-neutral-600">
            Elle aura accès à tout : l&apos;équipe, les commissions, les clients et les versements. Pour confirmer,
            retape son email.
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <input
              name="confirmation_admin"
              value={retape}
              onChange={(e) => setRetape(e.target.value)}
              autoComplete="off"
              autoFocus
              placeholder="Son email, à retaper"
              className={`${CHAMP} min-w-64 flex-1`}
            />
            <button
              type="submit"
              disabled={enCours || !memeEmail(retape, email)}
              className="rounded-lg bg-red-700 px-4 py-2 font-medium text-white hover:bg-red-800 disabled:opacity-40"
            >
              {enCours ? "Ajout…" : "Oui, l'ajouter comme responsable"}
            </button>
            <button
              type="button"
              onClick={() => {
                setConfirmer(false);
                setRetape("");
              }}
              className="rounded-lg border border-neutral-300 px-4 py-2 hover:bg-neutral-100"
            >
              Annuler
            </button>
          </div>
        </div>
      )}

      {etat.statut === "erreur" && <p className="text-sm text-red-700 sm:col-span-2 xl:col-span-3">{etat.message}</p>}
      {etat.statut === "ok" && (
        <p className="rounded-lg bg-green-50 px-4 py-3 text-sm text-green-800 sm:col-span-2 xl:col-span-3">
          {etat.email} est ajouté{etat.admin ? " comme responsable" : ""}. Dis-lui d&apos;aller sur le site, de cliquer sur
          « Première connexion », de taper son email puis de choisir son mot de passe avec le lien reçu.
        </p>
      )}
    </form>
  );
}
