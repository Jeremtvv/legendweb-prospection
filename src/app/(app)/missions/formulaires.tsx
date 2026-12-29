"use client";

import { useState, type ReactNode } from "react";
import { BoutonConfirme, useEnvoi } from "@/components/avis";
import { donnerMission, modifierMission, rendreMission, type SaisieMission, supprimerMission } from "./actions";

type Personne = { email: string; nom: string };

// Donner une mission, ou en modifier une (mission : ce qui est déjà écrit).
export function FormulaireMission({
  stagiaires,
  mission,
  fermer,
}: {
  stagiaires: Personne[];
  mission?: SaisieMission & { id: string };
  fermer?: () => void;
}) {
  const vide: SaisieMission = { pour: stagiaires.length === 1 ? stagiaires[0].email : "", titre: "", consigne: "", pour_le: "" };
  const [s, setS] = useState<SaisieMission>(mission ?? vide);
  const { enCours, envoyer } = useEnvoi();
  const changer = (c: keyof SaisieMission) => (e: { target: { value: string } }) => setS((x) => ({ ...x, [c]: e.target.value }));
  const etiquette = "flex min-w-0 flex-col gap-2 text-base font-semibold";
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (mission) envoyer(() => modifierMission(mission.id, s), fermer);
        else envoyer(() => donnerMission(s), () => setS({ ...vide, pour: s.pour }));
      }}
      className="flex flex-col gap-4"
    >
      <div className="flex flex-wrap gap-4">
        <label className={`${etiquette} flex-[3_1_280px]`}>
          Ce qu&apos;il y a à faire
          <input required maxLength={120} value={s.titre} onChange={changer("titre")} placeholder="Écrire 3 idées de publication Instagram" className="champ" />
        </label>
        {(stagiaires.length > 1 || mission) && (
          <label className={`${etiquette} flex-[1_1_160px]`}>
            Pour
            <select required value={s.pour} onChange={changer("pour")} className="champ">
              <option value="" disabled>
                Choisir…
              </option>
              {stagiaires.map((p) => (
                <option key={p.email} value={p.email}>
                  {p.nom}
                </option>
              ))}
            </select>
          </label>
        )}
        <label className={`${etiquette} flex-[1_1_160px]`}>
          Pour quand (facultatif)
          <input type="date" value={s.pour_le} onChange={changer("pour_le")} className="champ" />
        </label>
      </div>
      <label className={etiquette}>
        Explications et liens (facultatif)
        <textarea rows={3} maxLength={4000} value={s.consigne} onChange={changer("consigne")} className="champ" />
      </label>
      <div className="flex flex-wrap gap-3">
        <button type="submit" disabled={enCours} className="bouton">
          {enCours ? "Un instant…" : mission ? "Enregistrer" : "Donner la mission"}
        </button>
        {fermer && (
          <button type="button" onClick={fermer} className="bouton-2">
            Annuler
          </button>
        )}
      </div>
    </form>
  );
}

// Une mission vue par un responsable : la lire, la modifier ou la supprimer.
export function LigneResponsable({ mission, stagiaires, children }: { mission: SaisieMission & { id: string }; stagiaires: Personne[]; children: ReactNode }) {
  const [ouvert, setOuvert] = useState(false);
  if (ouvert) return <FormulaireMission stagiaires={stagiaires} mission={mission} fermer={() => setOuvert(false)} />;
  return (
    <>
      {children}
      <div className="flex flex-wrap gap-5">
        <button type="button" onClick={() => setOuvert(true)} className="bouton-lien">
          Modifier
        </button>
        <BoutonConfirme
          action={() => supprimerMission(mission.id)}
          libelle="Supprimer"
          titre="Supprimer cette mission ?"
          oui="Oui, supprimer"
          danger
          className="bouton-lien text-doux!"
        >
          <p className="font-medium text-clair">{mission.titre}</p>
          <p>Elle disparaît aussi pour le stagiaire, avec ce qu&apos;il a répondu.</p>
        </BoutonConfirme>
      </div>
    </>
  );
}

// « C'est fait » : le stagiaire peut laisser un mot ou un lien avant de confirmer.
export function RendreMission({ id, retour }: { id: string; retour: string }) {
  const [ouvert, setOuvert] = useState(false);
  const [mot, setMot] = useState(retour);
  const { enCours, envoyer } = useEnvoi();
  if (!ouvert) {
    return (
      <button type="button" onClick={() => setOuvert(true)} className="bouton self-start">
        C&apos;est fait
      </button>
    );
  }
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        envoyer(() => rendreMission(id, true, mot));
      }}
      className="entre flex flex-col gap-3"
    >
      <label className="flex flex-col gap-2 text-base font-semibold">
        Un mot ou un lien pour Jerem et Kylian (facultatif)
        <textarea autoFocus rows={2} maxLength={2000} value={mot} onChange={(e) => setMot(e.target.value)} className="champ" />
      </label>
      <div className="flex flex-wrap gap-3">
        <button type="submit" disabled={enCours} className="bouton">
          {enCours ? "Un instant…" : "Terminer la mission"}
        </button>
        <button type="button" onClick={() => setOuvert(false)} className="bouton-2">
          Annuler
        </button>
      </div>
    </form>
  );
}

export function RouvrirMission({ id }: { id: string }) {
  const { enCours, envoyer } = useEnvoi();
  return (
    <button type="button" disabled={enCours} onClick={() => envoyer(() => rendreMission(id, false, ""))} className="bouton-lien self-start">
      {enCours ? "Un instant…" : "Pas finie, la rouvrir"}
    </button>
  );
}
