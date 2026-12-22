"use client";

import { useState } from "react";
import { BoutonConfirme, Confirmation, useEnvoi } from "@/components/avis";
import { dateFr, eur } from "@/lib/commissions";
import { lireMontant } from "@/lib/montants";
import { ajouterVersement, changerAcces, changerFinContrat, changerZone, resilierContrat } from "./actions";

const CASE = "rounded-lg border border-neutral-300 bg-transparent px-2 py-1";
const OK = "rounded-lg border border-neutral-300 px-2 py-1 hover:bg-neutral-50 disabled:opacity-40";

export function ZoneMembre({ email, nom, zone }: { email: string; nom: string; zone: string | null }) {
  const [valeur, setValeur] = useState(zone ?? "");
  const { enCours, envoyer } = useEnvoi();
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        envoyer(() => changerZone(email, valeur));
      }}
      className="flex gap-2"
    >
      <input value={valeur} onChange={(e) => setValeur(e.target.value)} aria-label={`Zone de ${nom}`} placeholder="Aucune" className={`${CASE} w-36`} />
      <button type="submit" disabled={enCours || valeur.trim() === (zone ?? "")} className={OK}>
        OK
      </button>
    </form>
  );
}

export function FinContratMembre({ email, nom, fin }: { email: string; nom: string; fin: string | null }) {
  const [valeur, setValeur] = useState(fin ?? "");
  const [demande, setDemande] = useState(false);
  const { enCours, envoyer } = useEnvoi();
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        setDemande(true);
      }}
      className="flex gap-2"
    >
      <input type="date" value={valeur} onChange={(e) => setValeur(e.target.value)} aria-label={`Fin de contrat de ${nom}`} className={CASE} />
      <button type="submit" disabled={enCours || valeur === (fin ?? "")} className={OK}>
        OK
      </button>
      {demande && (
        <Confirmation
          titre={`Changer la fin de contrat de ${nom} ?`}
          oui="Oui, changer"
          surNon={() => setDemande(false)}
          surOui={() => {
            setDemande(false);
            envoyer(() => changerFinContrat(email, valeur));
          }}
        >
          <p className="font-medium text-neutral-900">
            {fin ? dateFr(fin) : "Aucune date"} → {valeur ? dateFr(valeur) : "Aucune date"}
          </p>
          <p>Après cette date, cette personne ne peut plus appeler, et ses commissions au-delà des 12 mois garantis s&apos;arrêtent.</p>
        </Confirmation>
      )}
    </form>
  );
}

export function AccesMembre({ email, nom, actif }: { email: string; nom: string; actif: boolean }) {
  return (
    <BoutonConfirme
      action={() => changerAcces(email, !actif)}
      libelle={actif ? "Désactiver" : "Réactiver"}
      titre={actif ? `Désactiver ${nom} ?` : `Réactiver ${nom} ?`}
      oui={actif ? "Oui, désactiver" : "Oui, réactiver"}
      danger={actif}
      className="rounded-lg border border-neutral-300 px-3 py-1 hover:bg-neutral-50"
    >
      <p>
        {actif
          ? "Cette personne perd tout accès au site, cagnotte comprise, et son contrat se termine aujourd'hui."
          : "Cette personne retrouve son accès au site. Si sa fin de contrat est passée, elle est effacée."}
      </p>
    </BoutonConfirme>
  );
}

export function BoutonResilier({ id, appelant, client }: { id: string; appelant: string; client: string }) {
  return (
    <BoutonConfirme
      action={() => resilierContrat(id, appelant)}
      libelle="Résilié aujourd'hui"
      titre={`Noter que ${client} a résilié ?`}
      oui="Oui, il a résilié"
      danger
      className="text-xs text-red-700 hover:underline"
    >
      <p>L&apos;appelant ne touchera plus de nouvelle commission sur ce client. Ce qui est déjà gagné ne change pas. Si le client part pendant les 14 premiers jours, rien n&apos;est dû.</p>
    </BoutonConfirme>
  );
}

const CHAMP = "rounded-lg border border-neutral-300 bg-transparent px-3 py-2 text-sm";
const VERSEMENT_VIDE = { montant: "", verse_le: "", note: "" };

export function FormulaireVersement({ appelant, nom }: { appelant: string; nom: string }) {
  const [s, setS] = useState(VERSEMENT_VIDE);
  const [erreur, setErreur] = useState<string | null>(null);
  const [montant, setMontant] = useState<number | null>(null);
  const { enCours, envoyer } = useEnvoi();
  const changer = (c: keyof typeof s) => (e: { target: { value: string } }) => {
    setS((x) => ({ ...x, [c]: e.target.value }));
    setErreur(null);
  };
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const n = lireMontant(s.montant);
        if (!n) return setErreur("Écris un montant plus grand que 0, par exemple 50 ou 49,90.");
        setMontant(n);
      }}
      className="mt-4 flex flex-wrap items-end gap-3"
    >
      <label className="flex flex-col gap-1 text-sm">
        Montant (€)
        <input value={s.montant} onChange={changer("montant")} inputMode="decimal" className={`${CHAMP} w-28`} />
      </label>
      <label className="flex flex-col gap-1 text-sm">
        Versé le
        <input type="date" value={s.verse_le} onChange={changer("verse_le")} className={CHAMP} />
      </label>
      <label className="flex flex-col gap-1 text-sm">
        Note
        <input value={s.note} onChange={changer("note")} placeholder="Virement facture n°…" className={CHAMP} />
      </label>
      <button type="submit" disabled={enCours} className="rounded-lg border border-neutral-300 px-3 py-2 text-sm hover:bg-neutral-50 disabled:opacity-50">
        {enCours ? "Un instant…" : "Noter le versement"}
      </button>
      {erreur && <p role="alert" className="w-full text-sm text-red-700">{erreur}</p>}
      {montant !== null && (
        <Confirmation
          titre={`Noter un versement de ${eur(montant)} à ${nom} ?`}
          oui="Oui, le noter"
          surNon={() => setMontant(null)}
          surOui={() => {
            setMontant(null);
            envoyer(() => ajouterVersement(appelant, s), () => setS(VERSEMENT_VIDE));
          }}
        >
          <p>Ce montant sera retiré de sa cagnotte. Le site ne fait pas le virement : il le note seulement.</p>
        </Confirmation>
      )}
    </form>
  );
}
