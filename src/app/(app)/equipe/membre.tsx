"use client";

import Link from "next/link";
import { useState } from "react";
import { BoutonConfirme, Confirmation, useEnvoi } from "@/components/avis";
import { Icone } from "@/components/icones";
import { dateFr, eur } from "@/lib/commissions";
import { lireMontant } from "@/lib/montants";
import { ajouterVersement, changerAcces, changerFinContrat, changerZone, resilierContrat } from "./actions";

export type Membre = {
  email: string;
  nom: string;
  zone: string | null;
  fin: string | null;
  actif: boolean;
  etat: string;
  ton: "" | "ambre" | "rouge";
};

// L'équipe : une ligne par appelant, qui s'ouvre sur ses réglages.
export function Membres({ membres }: { membres: Membre[] }) {
  const [ouvert, setOuvert] = useState<string | null>(null);
  if (!membres.length) {
    return <p className="rounded-[28px] border-[1.5px] border-dashed border-bord p-7 text-base text-doux">Ajoute une première personne, ou accepte une candidature.</p>;
  }
  return (
    <ul className="flex flex-col gap-3">
      {membres.map((m) => {
        const o = ouvert === m.email;
        return (
          <li key={m.email} className="overflow-hidden rounded-[28px] bg-carte">
            <button
              type="button"
              aria-expanded={o}
              onClick={() => setOuvert(o ? null : m.email)}
              className="flex min-h-[92px] w-full cursor-pointer flex-wrap items-center gap-x-5 gap-y-3 px-6 py-[18px] text-left transition-colors hover:bg-actif/50"
            >
              <span aria-hidden className="flex size-[52px] shrink-0 items-center justify-center rounded-[18px] bg-actif text-xl font-semibold text-vert uppercase">
                {m.nom[0]}
              </span>
              <span className="flex min-w-0 flex-[1_1_150px] flex-col gap-0.5">
                <span className="text-[19px] font-semibold">{m.nom}</span>
                <span className="text-base text-doux">{m.zone || "Toute la France"}</span>
              </span>
              <span className={`pastille ${m.ton ? `pastille-${m.ton}` : ""}`}>{m.etat}</span>
              <span aria-hidden className={`text-doux transition-transform duration-200 ${o ? "rotate-180" : ""}`}>
                <Icone nom="bas" taille={20} />
              </span>
            </button>
            <div className="tiroir" data-ouvert={o} inert={!o}>
              <div>
                <div className="flex flex-col gap-4 px-6 pt-1 pb-6">
                  <div className="flex flex-wrap items-end gap-3">
                    <ZoneMembre key={`z${m.zone}`} email={m.email} zone={m.zone} />
                    <FinContratMembre key={`f${m.fin}`} email={m.email} nom={m.nom} fin={m.fin} />
                  </div>
                  <div className="flex flex-wrap items-center gap-3">
                    <Link href={`/equipe/${encodeURIComponent(m.email)}`} className="bouton-2 min-h-[52px]!">
                      Voir ses appels et sa cagnotte
                    </Link>
                    <AccesMembre email={m.email} nom={m.nom} actif={m.actif} />
                    <span className="text-[15px] break-all text-doux">{m.email}</span>
                  </div>
                </div>
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

const ETIQUETTE = "flex min-w-0 flex-1 flex-col gap-2 text-[15px] text-doux";

function ZoneMembre({ email, zone }: { email: string; zone: string | null }) {
  const [valeur, setValeur] = useState(zone ?? "");
  const { enCours, envoyer } = useEnvoi();
  const change = valeur.trim() !== (zone ?? "");
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (change) envoyer(() => changerZone(email, valeur));
      }}
      className="flex flex-[1_1_240px] items-end gap-2"
    >
      <label className={ETIQUETTE}>
        Zone
        <input value={valeur} onChange={(e) => setValeur(e.target.value)} placeholder="Toute la France" className="champ w-full" />
      </label>
      {change && (
        <button type="submit" disabled={enCours} className="bouton entre">
          Garder
        </button>
      )}
    </form>
  );
}

function FinContratMembre({ email, nom, fin }: { email: string; nom: string; fin: string | null }) {
  const [valeur, setValeur] = useState(fin ?? "");
  const [demande, setDemande] = useState(false);
  const { enCours, envoyer } = useEnvoi();
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        setDemande(true);
      }}
      className="flex flex-[1_1_220px] items-end gap-2"
    >
      <label className={ETIQUETTE}>
        Fin de contrat
        <input type="date" value={valeur} onChange={(e) => setValeur(e.target.value)} className="champ w-full" />
      </label>
      {valeur !== (fin ?? "") && (
        <button type="submit" disabled={enCours} className="bouton entre">
          Garder
        </button>
      )}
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
          <p className="font-medium text-clair">
            {fin ? dateFr(fin) : "Aucune date"} → {valeur ? dateFr(valeur) : "Aucune date"}
          </p>
          <p>Après cette date, cette personne ne peut plus appeler, et ses commissions au-delà des 12 mois garantis s&apos;arrêtent.</p>
        </Confirmation>
      )}
    </form>
  );
}

function AccesMembre({ email, nom, actif }: { email: string; nom: string; actif: boolean }) {
  return (
    <BoutonConfirme
      action={() => changerAcces(email, !actif)}
      libelle={actif ? "Couper l'accès" : "Rendre l'accès"}
      titre={actif ? `Couper l'accès de ${nom} ?` : `Rendre l'accès à ${nom} ?`}
      oui={actif ? "Oui, couper l'accès" : "Oui, rendre l'accès"}
      danger={actif}
      className={`bouton-2 min-h-[52px]! ${actif ? "border-danger! text-danger!" : ""}`}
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

const CHAMP = "champ";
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
      <label className="flex flex-col gap-2 text-[15px] text-doux">
        Montant (€)
        <input value={s.montant} onChange={changer("montant")} inputMode="decimal" className={`${CHAMP} w-28`} />
      </label>
      <label className="flex flex-col gap-2 text-[15px] text-doux">
        Versé le
        <input type="date" value={s.verse_le} onChange={changer("verse_le")} className={CHAMP} />
      </label>
      <label className="flex flex-col gap-2 text-[15px] text-doux">
        Note
        <input value={s.note} onChange={changer("note")} placeholder="Virement facture n°…" className={CHAMP} />
      </label>
      <button type="submit" disabled={enCours} className="bouton-2 min-h-[52px]!">
        {enCours ? "Un instant…" : "Noter le versement"}
      </button>
      {erreur && <p role="alert" className="w-full text-danger">{erreur}</p>}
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
