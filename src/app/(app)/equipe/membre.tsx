"use client";

import Link from "next/link";
import { useState } from "react";
import { BoutonConfirme, Confirmation, useEnvoi } from "@/components/avis";
import { BoutonCopier } from "@/components/bouton-copier";
import { Icone } from "@/components/icones";
import { dateFr, eur } from "@/lib/commissions";
import { lireMontant, type Retour } from "@/lib/montants";
import {
  ajouterVersement,
  changerAcces,
  changerFinContrat,
  changerNom,
  changerStagiaire,
  changerZone,
  envoyerConnexion,
  passerResponsable,
  repasserAppelant,
  resilierContrat,
} from "./actions";

export type Membre = {
  email: string;
  nom: string;
  stagiaire: boolean;
  zone: string | null;
  fin: string | null;
  actif: boolean;
  etat: string;
  ton: "" | "ambre" | "rouge";
  connexion: string; // le message qui explique comment entrer sur le site
};

export type Responsable = Pick<Membre, "email" | "nom" | "actif" | "etat" | "ton"> & { cagnotte: string | null; moi: boolean };

const simple = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

// Toute l'équipe, avec la recherche et le filtre au-dessus.
export function Personnes({
  appelants,
  responsables,
  emailBranche,
  proprietaire,
}: {
  appelants: Membre[];
  responsables: Responsable[];
  emailBranche: boolean;
  proprietaire: boolean; // Jérémy ou Kylian : eux seuls nomment, coupent ou changent un responsable
}) {
  const [mot, setMot] = useState("");
  const [role, setRole] = useState("");
  const garde = (m: Pick<Membre, "nom" | "email">) => simple(`${m.nom} ${m.email}`).includes(simple(mot.trim()));
  const a = role === "admin" ? [] : appelants.filter((m) => garde(m) && (!role || m.stagiaire === (role === "stagiaire")));
  const r = role && role !== "admin" ? [] : responsables.filter(garde);
  const filtre = !!mot.trim() || !!role;
  return (
    <>
      <div className="flex flex-wrap gap-3">
        <input
          type="search"
          value={mot}
          onChange={(e) => setMot(e.target.value)}
          aria-label="Chercher une personne"
          placeholder="Chercher un nom ou un email"
          className="champ min-w-0 flex-[1_1_240px]"
        />
        <select value={role} onChange={(e) => setRole(e.target.value)} aria-label="Filtrer par rôle" className="champ w-auto! flex-[0_1_220px]">
          <option value="">Tous les rôles</option>
          <option value="appelant">Appelants</option>
          <option value="stagiaire">Stagiaires</option>
          <option value="admin">Responsables</option>
        </select>
      </div>
      {filtre && !a.length && !r.length && (
        <div role="status" className="flex flex-wrap items-center gap-x-5 gap-y-2 px-1 text-base text-doux">
          Personne ne correspond.
          <button
            type="button"
            onClick={() => {
              setMot("");
              setRole("");
            }}
            className="bouton-lien"
          >
            Voir toute l&apos;équipe
          </button>
        </div>
      )}
      {(a.length > 0 || !filtre) && (
        <>
          <Membres membres={a} emailBranche={emailBranche} proprietaire={proprietaire} />
          <p className="px-1 text-[15px] leading-normal text-doux">
            Après sa fin de contrat, un appelant ne peut plus appeler ni chercher, mais il garde sa cagnotte pour être payé.
            « Couper l&apos;accès » lui retire tout, cagnotte comprise. Un stagiaire n&apos;a pas de cagnotte.
          </p>
        </>
      )}
      {r.length > 0 && (
        <section className="carte">
          <h2 className="mb-2">Responsables</h2>
          <p className="mb-2 text-base text-doux">Jérémy et Kylian voient tout. Un appelant ou un stagiaire ne voit que ses recherches, ses entreprises et ses appels. Un autre responsable a seulement les accès d&apos;un appelant, tant qu&apos;ils ne lui en ouvrent pas plus.</p>
          <ul>
            {r.map((m) => (
              <li key={m.email} className="rangee flex-wrap">
                <Initiale nom={m.nom} />
                <span className="flex min-w-0 flex-[1_1_150px] flex-col">
                  <span className="text-lg font-semibold">{m.nom}</span>
                  <span className="truncate text-[15px] text-doux">{m.email}</span>
                </span>
                {m.cagnotte && (
                  <Link href={m.cagnotte} className="bouton-lien">
                    {m.cagnotte === "/gains" ? "Ma cagnotte" : "Voir sa cagnotte"}
                  </Link>
                )}
                <span className={`pastille ${m.ton ? `pastille-${m.ton}` : ""}`}>{m.moi ? "Toi" : m.etat}</span>
                {proprietaire && !m.moi && (
                  <span className="flex w-full flex-wrap gap-3 pb-2">
                    <BoutonConfirme
                      action={() => repasserAppelant(m.email)}
                      libelle="Repasser appelant"
                      titre={`Repasser ${m.nom} appelant ?`}
                      oui="Oui, repasser appelant"
                      danger
                      className="bouton-2 min-h-[52px]!"
                    >
                      <p>Cette personne ne verra plus que ses recherches, ses entreprises et ses appels. Ses clients signés, sa cagnotte et ses messages sont gardés.</p>
                    </BoutonConfirme>
                    <AccesMembre email={m.email} nom={m.nom} actif={m.actif} responsable />
                  </span>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

function Initiale({ nom }: { nom: string }) {
  return (
    <span aria-hidden className="flex size-[52px] shrink-0 items-center justify-center rounded-[18px] bg-actif text-xl font-semibold text-vert uppercase">
      {nom[0]}
    </span>
  );
}

// Les appelants et les stagiaires : une ligne chacun, qui s'ouvre sur ses réglages.
function Membres({ membres, emailBranche, proprietaire }: { membres: Membre[]; emailBranche: boolean; proprietaire: boolean }) {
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
              <Initiale nom={m.nom} />
              <span className="flex min-w-0 flex-[1_1_150px] flex-col gap-0.5">
                <span className="text-[19px] font-semibold">{m.nom}</span>
                <span className="text-base text-doux">
                  {m.stagiaire && "Stagiaire, "}
                  {m.zone || (m.stagiaire ? "toute la France" : "Toute la France")}
                </span>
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
                    <TexteMembre key={`n${m.nom}`} libelle="Nom" valeur={m.nom} enregistrer={(v) => changerNom(m.email, v)} />
                    <TexteMembre
                      key={`z${m.zone}`}
                      libelle="Zone"
                      valeur={m.zone ?? ""}
                      vide="Toute la France"
                      enregistrer={(v) => changerZone(m.email, v)}
                    />
                    <FinContratMembre key={`f${m.fin}`} email={m.email} nom={m.nom} fin={m.fin} stagiaire={m.stagiaire} />
                  </div>
                  <div className="flex flex-wrap items-center gap-3">
                    <Link href={`/equipe/${encodeURIComponent(m.email)}`} className="bouton-2 min-h-[52px]!">
                      {m.stagiaire ? "Voir ses appels" : "Voir ses appels et sa cagnotte"}
                    </Link>
                    {m.stagiaire && m.actif && (
                      <Link href="/missions" className="bouton-2 min-h-[52px]!">
                        Ses missions
                      </Link>
                    )}
                    {m.actif &&
                      (emailBranche ? (
                        <BoutonConfirme
                          action={() => envoyerConnexion(m.email)}
                          libelle="Envoyer son lien de connexion"
                          titre={`Envoyer un email à ${m.nom} ?`}
                          oui="Oui, l'envoyer"
                          className="bouton-2 min-h-[52px]!"
                        >
                          <p>Il explique comment choisir son mot de passe : pour une première connexion, ou un mot de passe oublié.</p>
                          <p className="break-all text-clair">{m.email}</p>
                        </BoutonConfirme>
                      ) : (
                        <BoutonCopier texte={m.connexion} libelle="Copier son message de connexion" />
                      ))}
                    {m.actif && <BoutonStagiaire email={m.email} nom={m.nom} stagiaire={m.stagiaire} />}
                    {m.actif && proprietaire && !m.stagiaire && <RoleMembre email={m.email} nom={m.nom} />}
                    <AccesMembre email={m.email} nom={m.nom} actif={m.actif} stagiaire={m.stagiaire} />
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

// Un réglage en texte (nom, zone) : le bouton « Garder » n'apparaît que si on l'a changé.
function TexteMembre({
  libelle,
  valeur: depart,
  vide,
  enregistrer,
}: {
  libelle: string;
  valeur: string;
  vide?: string;
  enregistrer: (valeur: string) => Promise<Retour>;
}) {
  const [valeur, setValeur] = useState(depart);
  const { enCours, envoyer } = useEnvoi();
  const change = valeur.trim() !== depart;
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (change) envoyer(() => enregistrer(valeur));
      }}
      className="flex flex-[1_1_240px] items-end gap-2"
    >
      <label className={ETIQUETTE}>
        {libelle}
        <input value={valeur} onChange={(e) => setValeur(e.target.value)} placeholder={vide} className="champ w-full" />
      </label>
      {change && (
        <button type="submit" disabled={enCours} className="bouton entre">
          Garder
        </button>
      )}
    </form>
  );
}

// Un stagiaire qui reste devient appelant ; un appelant ajouté par erreur devient stagiaire.
function BoutonStagiaire({ email, nom, stagiaire }: { email: string; nom: string; stagiaire: boolean }) {
  return (
    <BoutonConfirme
      action={() => changerStagiaire(email, !stagiaire)}
      libelle={stagiaire ? "Passer appelant" : "Passer stagiaire"}
      titre={`Passer ${nom} ${stagiaire ? "appelant" : "stagiaire"} ?`}
      oui={`Oui, passer ${stagiaire ? "appelant" : "stagiaire"}`}
      className="bouton-2 min-h-[52px]!"
    >
      {stagiaire ? (
        <>
          <p>Cette personne sera payée à la commission sur ses prochains clients et aura une cagnotte. Les clients trouvés pendant son stage ne lui rapportent rien.</p>
          <p>Sa fin de stage est effacée, et elle ne verra plus ses missions.</p>
        </>
      ) : (
        <p>Cette personne garde ses entreprises et ses appels. Elle ne touchera pas de commission et recevra des missions.</p>
      )}
    </BoutonConfirme>
  );
}

function FinContratMembre({ email, nom, fin, stagiaire }: { email: string; nom: string; fin: string | null; stagiaire: boolean }) {
  const quoi = stagiaire ? "Fin de stage" : "Fin de contrat";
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
        {quoi}
        <input type="date" value={valeur} onChange={(e) => setValeur(e.target.value)} className="champ w-full" />
      </label>
      {valeur !== (fin ?? "") && (
        <button type="submit" disabled={enCours} className="bouton entre">
          Garder
        </button>
      )}
      {demande && (
        <Confirmation
          titre={`Changer la ${quoi.toLowerCase()} de ${nom} ?`}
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
          <p>
            Après cette date, cette personne ne peut plus appeler
            {stagiaire ? " ni rendre de mission." : ", et ses commissions au-delà des 12 mois garantis s'arrêtent."}
          </p>
        </Confirmation>
      )}
    </form>
  );
}

// Il faut retaper son email, comme à l'ajout.
function RoleMembre({ email, nom }: { email: string; nom: string }) {
  const [demande, setDemande] = useState(false);
  const [retape, setRetape] = useState("");
  const { enCours, envoyer } = useEnvoi();
  const fermer = () => {
    setDemande(false);
    setRetape("");
  };
  return (
    <>
      <button type="button" disabled={enCours} onClick={() => setDemande(true)} className="bouton-2 min-h-[52px]!">
        {enCours ? "Un instant…" : "Passer responsable"}
      </button>
      {demande && (
        <Confirmation
          titre={`Passer ${nom} responsable ?`}
          oui="Oui, passer responsable"
          danger
          bloque={retape.trim().toLowerCase() !== email}
          surNon={fermer}
          surOui={() => {
            fermer();
            envoyer(() => passerResponsable(email, retape));
          }}
        >
          <p className="font-medium text-clair">
            Au début, elle garde les accès d&apos;un appelant : ni l&apos;argent des autres, ni l&apos;équipe, ni les emails.
          </p>
          <p>Ses clients signés, sa cagnotte et ses messages sont gardés. Sa fin de contrat, s&apos;il y en a une, est effacée.</p>
          <p>Jérémy et Kylian peuvent revenir en arrière sur cette page.</p>
          <label className="mt-2 flex flex-col gap-2 text-clair">
            <span>
              Pour confirmer, retape son email : <span className="break-all">{email}</span>
            </span>
            <input value={retape} onChange={(e) => setRetape(e.target.value)} autoComplete="off" className="champ" />
          </label>
        </Confirmation>
      )}
    </>
  );
}

function AccesMembre({
  email,
  nom,
  actif,
  responsable,
  stagiaire,
}: {
  email: string;
  nom: string;
  actif: boolean;
  responsable?: boolean;
  stagiaire?: boolean;
}) {
  const contrat = stagiaire ? "stage" : "contrat";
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
          ? `Cette personne perd tout accès au site${stagiaire ? "" : ", cagnotte comprise"}, et son ${contrat} se termine aujourd'hui.`
          : `Cette personne retrouve son accès au site. Si sa fin de ${contrat} est passée, elle est effacée.`}
      </p>
      {responsable && !actif && <p className="font-medium text-clair">Elle retrouve les accès qu&apos;elle avait comme responsable.</p>}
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
