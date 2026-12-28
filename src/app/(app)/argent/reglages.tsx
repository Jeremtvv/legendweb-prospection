"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { BoutonConfirme, Confirmation, useEnvoi } from "@/components/avis";
import { eur, eurCourt, type Palier, type Plan } from "@/lib/commissions";
import { CASES_PLAN, verifierPalier, verifierPlan, type SaisiePlan, type ValeursPlan } from "@/lib/montants";
import { enregistrerPalier, enregistrerPlan, supprimerPalier, supprimerPlan } from "../equipe/actions";

const LIGNE = "border-t border-actif py-5";
const FORMULAIRE = "flex flex-wrap items-end gap-3";
const SUPPRIMER = "b min-h-[52px] cursor-pointer rounded-2xl px-4 text-base font-medium text-danger";
const enTexte = (n: number) => String(n).replace(".", ",");

function Champ({ valeur, changer, libelle, euros, large, ...reste }: {
  valeur: string;
  changer: (v: string) => void;
  libelle: string;
  euros?: boolean;
  large?: boolean;
  placeholder?: string;
  inputMode?: "numeric" | "decimal";
}) {
  return (
    <label className={`flex flex-col gap-2 text-[15px] text-doux ${large ? "flex-[2_1_180px]" : "flex-[1_1_120px]"}`}>
      {libelle}
      <span className="relative">
        <input value={valeur} onChange={(e) => changer(e.target.value)} className={`champ w-full ${euros ? "pr-9! text-right" : ""}`} {...reste} />
        {euros && <span className="pointer-events-none absolute top-1/2 right-4 -translate-y-1/2">€</span>}
      </span>
    </label>
  );
}

function BoutonLigne({ nouveau, modifie, enCours }: { nouveau: boolean; modifie: boolean; enCours: boolean }) {
  return (
    <button type="submit" disabled={enCours || !modifie} className="bouton disabled:bg-actif! disabled:text-doux!">
      {enCours ? "Un instant…" : nouveau ? "Ajouter" : "Enregistrer"}
    </button>
  );
}

function BoutonModifier({ ouvert, changer }: { ouvert: boolean; changer: (o: boolean) => void }) {
  return (
    <button type="button" aria-expanded={ouvert} onClick={() => changer(!ouvert)} className="bouton-lien">
      {ouvert ? "Terminé" : "Modifier"}
    </button>
  );
}

// Sous la ligne : ce qui ne va pas, ou le rappel que rien n'est encore enregistré.
function Rappel({ erreur, modifie, nouveau }: { erreur: string | null; modifie: boolean; nouveau: boolean }) {
  if (erreur) return <p role="alert" className="pt-3 text-danger">{erreur}</p>;
  if (modifie) return <p className="pt-3 text-[15px] text-ambre">Pas encore {nouveau ? "ajouté" : "enregistré"}.</p>;
  return null;
}

function Changement({ libelle, avant, apres }: { libelle: string; avant?: string; apres: string }) {
  if (avant === apres) return null;
  return (
    <p className="flex flex-wrap justify-between gap-2 border-b border-actif pb-2">
      <span>{libelle}</span>
      <span className="font-semibold text-clair">{avant === undefined ? apres : `${avant} → ${apres}`}</span>
    </p>
  );
}

export function ListePlans({ plans }: { plans: Plan[] }) {
  const [ouvert, setOuvert] = useState(plans.length === 0);
  return (
    <section className="carte flex min-w-0 flex-[999_1_560px] flex-col gap-3">
      <div className="flex items-center justify-between gap-3">
        <h2>Ce que gagne un appelant</h2>
        <BoutonModifier ouvert={ouvert} changer={setOuvert} />
      </div>
      {ouvert ? (
        <div className="entre">
          {/* La clé contient les montants : la ligne repart de ce qui est vraiment dans la base. */}
          {plans.map((p) => (
            <LignePlan key={[p.id, p.nom, ...CASES_PLAN.map(([c]) => p[c])].join("|")} plan={p} />
          ))}
          <LignePlan />
        </div>
      ) : (
        <table className="entre w-full text-left text-[15px] tabular-nums sm:text-[17px]">
          <thead className="align-bottom text-sm text-doux sm:text-[15px]">
            <tr className="*:py-3 *:font-medium">
              <th scope="col">Plan</th>
              <th scope="col" className="pl-2 text-right">Prix par mois</th>
              <th scope="col" className="pl-2 text-right">1er mois</th>
              <th scope="col" className="pl-2 text-right">Mois suivants</th>
            </tr>
          </thead>
          <tbody>
            {plans.map((p) => (
              <tr key={p.id} className="*:border-t *:border-actif *:py-4">
                <th scope="row" className="font-semibold">{p.nom}</th>
                <td className="text-right">{eurCourt(Number(p.prix_mensuel))}</td>
                <td className="text-right">{eurCourt(Number(p.commission_premier_mois))}</td>
                <td className="text-right">{eurCourt(Number(p.commission_mensuelle))}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <p className="text-[15px] leading-normal text-doux">
        Le 1er mois est versé 14 jours après la signature, puis chaque mois tant que le client reste (12 mois garantis,
        ensuite seulement si l&apos;appelant travaille encore avec vous). Un changement ne touche pas les clients déjà signés.
      </p>
    </section>
  );
}

function LignePlan({ plan }: { plan?: Plan }) {
  const depart: SaisiePlan = {
    nom: plan?.nom ?? "",
    prix_mensuel: plan ? enTexte(plan.prix_mensuel) : "",
    commission_premier_mois: plan ? enTexte(plan.commission_premier_mois) : "",
    commission_mensuelle: plan ? enTexte(plan.commission_mensuelle) : "",
  };
  const [saisie, setSaisie] = useState(depart);
  const [erreur, setErreur] = useState<string | null>(null);
  const [aConfirmer, setAConfirmer] = useState<ValeursPlan | null>(null);
  const { enCours, envoyer } = useEnvoi();
  const cles = Object.keys(depart) as (keyof SaisiePlan)[];
  const modifie = cles.some((c) => saisie[c].trim() !== depart[c]);
  const changer = (c: keyof SaisiePlan) => (v: string) => {
    setSaisie((s) => ({ ...s, [c]: v }));
    setErreur(null);
  };

  function demander(e: FormEvent) {
    e.preventDefault();
    const r = verifierPlan(saisie);
    if ("erreur" in r) return setErreur(r.erreur);
    setAConfirmer(r.valeurs);
  }

  return (
    <div className={LIGNE}>
      <form onSubmit={demander} className={FORMULAIRE}>
        <Champ valeur={saisie.nom} changer={changer("nom")} libelle={plan ? "Plan" : "Nouveau plan"} placeholder="Nom du plan" large />
        {CASES_PLAN.map(([c, libelle]) => (
          <Champ key={c} valeur={saisie[c]} changer={changer(c)} libelle={libelle} inputMode="decimal" euros />
        ))}
        <BoutonLigne nouveau={!plan} modifie={modifie} enCours={enCours} />
        {plan && (
          <BoutonConfirme
            action={() => supprimerPlan(plan.id)}
            libelle="Supprimer"
            titre={`Supprimer le plan « ${plan.nom} » ?`}
            oui="Oui, supprimer"
            danger
            className={SUPPRIMER}
          >
            <p>
              Prix {eur(plan.prix_mensuel)} par mois, commission {eur(plan.commission_premier_mois)} puis{" "}
              {eur(plan.commission_mensuelle)} par mois.
            </p>
            <p>On ne pourra plus le choisir pour un nouveau client. Les commissions des clients déjà signés ne changent pas.</p>
          </BoutonConfirme>
        )}
      </form>
      <Rappel erreur={erreur} modifie={modifie} nouveau={!plan} />
      {aConfirmer && (
        <Confirmation
          titre={plan ? `Modifier le plan « ${plan.nom} » ?` : `Ajouter le plan « ${aConfirmer.nom} » ?`}
          oui={plan ? "Oui, modifier" : "Oui, ajouter"}
          surNon={() => setAConfirmer(null)}
          surOui={() => {
            setAConfirmer(null);
            envoyer(() => enregistrerPlan(plan?.id ?? null, saisie), () => !plan && setSaisie(depart));
          }}
        >
          {plan && <Changement libelle="Nom" avant={plan.nom} apres={aConfirmer.nom} />}
          {CASES_PLAN.map(([c, libelle]) => (
            <Changement key={c} libelle={libelle} avant={plan && eur(plan[c])} apres={eur(aConfirmer[c])} />
          ))}
          <p>Ça compte pour les prochains clients signés. Les commissions des clients déjà signés ne changent pas.</p>
        </Confirmation>
      )}
    </div>
  );
}

// Les bonus se règlent au doigt, par pas de 10 €. « Modifier » ouvre le détail : montant exact, nombre de clients, ajout, retrait.
export function ListePaliers({ paliers }: { paliers: Palier[] }) {
  const [ouvert, setOuvert] = useState(paliers.length === 0);
  const [regles, setRegles] = useState<Record<string, number>>({});
  const [demande, setDemande] = useState(false);
  const { enCours, envoyer } = useEnvoi();
  const bonusDe = (p: Palier) => regles[p.id] ?? Number(p.bonus);
  const changes = paliers.filter((p) => bonusDe(p) !== Number(p.bonus));
  const regler = (p: Palier, d: number) => setRegles((r) => ({ ...r, [p.id]: Math.max(10, bonusDe(p) + d) }));

  // Un par un : si l'un ne passe pas, on s'arrête et on dit pourquoi.
  async function enregistrer() {
    for (const p of changes) {
      const r = await enregistrerPalier(p.id, { clients: String(p.clients), bonus: enTexte(bonusDe(p)) });
      if (!r.ok) return r;
    }
    return { ok: true, message: "C'est enregistré. Les bonus déjà gagnés ne changent pas." };
  }

  return (
    <section className="carte flex min-w-0 flex-[1_1_380px] flex-col gap-2">
      <div className="mb-1 flex items-center justify-between gap-3">
        <h2>Bonus par paliers</h2>
        <BoutonModifier ouvert={ouvert} changer={setOuvert} />
      </div>
      {ouvert ? (
        <div className="entre">
          {paliers.map((p) => (
            <LignePalier key={`${p.id}|${p.clients}|${p.bonus}`} palier={p} />
          ))}
          <LignePalier />
        </div>
      ) : (
        paliers.map((p) => (
          <div key={p.id} className="flex min-h-14 items-center justify-between gap-3 text-[17px]">
            <span>{clientsTexte(p.clients)}</span>
            <span className="flex items-center gap-1.5">
              <button type="button" onClick={() => regler(p, -10)} aria-label={`Baisser le bonus de ${clientsTexte(p.clients)}`} className={PAS}>
                −
              </button>
              <span aria-live="polite" className={`w-[76px] text-center text-[19px] font-semibold tabular-nums ${bonusDe(p) === Number(p.bonus) ? "" : "text-ambre"}`}>
                {eurCourt(bonusDe(p))}
              </span>
              <button type="button" onClick={() => regler(p, 10)} aria-label={`Monter le bonus de ${clientsTexte(p.clients)}`} className={PAS}>
                +
              </button>
            </span>
          </div>
        ))
      )}
      <div className="mt-auto flex min-h-[52px] flex-wrap items-center gap-3 pt-2">
        {!ouvert && changes.length > 0 ? (
          <>
            <button type="button" disabled={enCours} onClick={() => setDemande(true)} className="bouton entre flex-1">
              {enCours ? "Un instant…" : "Enregistrer ces bonus"}
            </button>
            <button type="button" disabled={enCours} onClick={() => setRegles({})} className="bouton-lien px-2">
              Annuler
            </button>
          </>
        ) : (
          <p className="text-[15px] leading-normal text-doux">
            Un client compte 14 jours après sa signature. Un bonus tombe une seule fois, et ceux déjà gagnés ne changent pas.
          </p>
        )}
      </div>
      {demande && (
        <Confirmation
          titre="Changer ces bonus ?"
          oui="Oui, enregistrer"
          surNon={() => setDemande(false)}
          surOui={() => {
            setDemande(false);
            envoyer(enregistrer, () => setRegles({}));
          }}
        >
          {changes.map((p) => (
            <Changement key={p.id} libelle={clientsTexte(p.clients)} avant={eur(Number(p.bonus))} apres={eur(bonusDe(p))} />
          ))}
          <p>Les bonus déjà gagnés ne changent pas.</p>
        </Confirmation>
      )}
    </section>
  );
}

const PAS = "b flex size-11 cursor-pointer items-center justify-center rounded-[14px] bg-actif text-[22px]";
const clientsTexte = (n: number) => `${n} client${n > 1 ? "s" : ""}`;

function LignePalier({ palier }: { palier?: Palier }) {
  const depart = { clients: palier ? String(palier.clients) : "", bonus: palier ? enTexte(palier.bonus) : "" };
  const [saisie, setSaisie] = useState(depart);
  const [erreur, setErreur] = useState<string | null>(null);
  const [aConfirmer, setAConfirmer] = useState<{ clients: number; bonus: number } | null>(null);
  const { enCours, envoyer } = useEnvoi();
  const modifie = saisie.clients.trim() !== depart.clients || saisie.bonus.trim() !== depart.bonus;
  const changer = (c: "clients" | "bonus") => (v: string) => {
    setSaisie((s) => ({ ...s, [c]: v }));
    setErreur(null);
  };

  function demander(e: FormEvent) {
    e.preventDefault();
    const r = verifierPalier(saisie);
    if ("erreur" in r) return setErreur(r.erreur);
    setAConfirmer(r.valeurs);
  }

  let suite: ReactNode = "Les bonus déjà gagnés ne changent pas.";
  if (aConfirmer && !palier) {
    suite = `Un appelant qui a déjà ${clientsTexte(aConfirmer.clients)} ou plus touchera aussi ce bonus.`;
  } else if (aConfirmer && palier && aConfirmer.clients !== palier.clients) {
    suite = `Les bonus déjà gagnés ne changent pas. Un appelant qui a déjà eu le bonus de ${clientsTexte(palier.clients)} touchera aussi celui de ${clientsTexte(aConfirmer.clients)}.`;
  }

  return (
    <div className={LIGNE}>
      <form onSubmit={demander} className={FORMULAIRE}>
        <Champ valeur={saisie.clients} changer={changer("clients")} libelle="Clients validés" inputMode="numeric" placeholder="Ex. 10" />
        <Champ valeur={saisie.bonus} changer={changer("bonus")} libelle="Bonus" inputMode="decimal" euros />
        <BoutonLigne nouveau={!palier} modifie={modifie} enCours={enCours} />
        {palier && (
          <BoutonConfirme
            action={() => supprimerPalier(palier.id)}
            libelle="Supprimer"
            titre={`Supprimer le bonus de ${eur(palier.bonus)} à ${clientsTexte(palier.clients)} ?`}
            oui="Oui, supprimer"
            danger
            className={SUPPRIMER}
          >
            <p>Les appelants qui ne l&apos;ont pas encore gagné ne le toucheront plus. Ceux qui l&apos;ont gagné le gardent.</p>
          </BoutonConfirme>
        )}
      </form>
      <Rappel erreur={erreur} modifie={modifie} nouveau={!palier} />
      {aConfirmer && (
        <Confirmation
          titre={palier ? "Modifier ce bonus ?" : "Ajouter ce bonus ?"}
          oui={palier ? "Oui, modifier" : "Oui, ajouter"}
          surNon={() => setAConfirmer(null)}
          surOui={() => {
            setAConfirmer(null);
            envoyer(() => enregistrerPalier(palier?.id ?? null, saisie), () => !palier && setSaisie(depart));
          }}
        >
          <Changement libelle="Clients validés" avant={palier && String(palier.clients)} apres={String(aConfirmer.clients)} />
          <Changement libelle="Bonus" avant={palier && eur(palier.bonus)} apres={eur(aConfirmer.bonus)} />
          <p>{suite}</p>
        </Confirmation>
      )}
    </div>
  );
}
