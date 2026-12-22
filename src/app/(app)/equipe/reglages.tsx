"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { BoutonConfirme, Confirmation, useEnvoi } from "@/components/avis";
import { eur, type Palier, type Plan } from "@/lib/commissions";
import { CASES_PLAN, verifierPalier, verifierPlan, type SaisiePlan, type ValeursPlan } from "@/lib/montants";
import { enregistrerPalier, enregistrerPlan, supprimerPalier, supprimerPlan } from "./actions";

const CASE = "w-full rounded-lg border border-neutral-300 bg-transparent px-2 py-1";
const LIGNE = "border-t border-neutral-200 py-2";
const SUPPRIMER = "rounded-lg px-2 py-1 text-red-700 hover:bg-red-50";
const enTexte = (n: number) => String(n).replace(".", ",");

function Champ({ valeur, changer, libelle, euros, ...reste }: {
  valeur: string;
  changer: (v: string) => void;
  libelle: string;
  euros?: boolean;
  placeholder?: string;
  inputMode?: "numeric" | "decimal";
}) {
  return (
    <span className="relative">
      <input
        value={valeur}
        onChange={(e) => changer(e.target.value)}
        aria-label={libelle}
        className={`${CASE} ${euros ? "pr-6 text-right" : ""}`}
        {...reste}
      />
      {euros && <span className="pointer-events-none absolute top-1/2 right-2 -translate-y-1/2 text-neutral-500">€</span>}
    </span>
  );
}

function BoutonLigne({ nouveau, modifie, enCours }: { nouveau: boolean; modifie: boolean; enCours: boolean }) {
  return (
    <button
      type="submit"
      disabled={enCours || !modifie}
      className="rounded-lg bg-emerald-700 px-3 py-1 font-medium text-white hover:bg-emerald-800 disabled:border disabled:border-neutral-300 disabled:bg-transparent disabled:text-neutral-500"
    >
      {enCours ? "Un instant…" : nouveau ? "Ajouter" : "Enregistrer"}
    </button>
  );
}

// Sous la ligne : ce qui ne va pas, ou le rappel que rien n'est encore enregistré.
function Rappel({ erreur, modifie, nouveau }: { erreur: string | null; modifie: boolean; nouveau: boolean }) {
  if (erreur) return <p role="alert" className="pt-2 text-red-700">{erreur}</p>;
  if (modifie) return <p className="pt-2 text-xs text-amber-700">Pas encore {nouveau ? "ajouté" : "enregistré"}.</p>;
  return null;
}

function Changement({ libelle, avant, apres }: { libelle: string; avant?: string; apres: string }) {
  if (avant === apres) return null;
  return (
    <p className="flex flex-wrap justify-between gap-2 border-b border-neutral-200 pb-2">
      <span>{libelle}</span>
      <span className="font-medium text-neutral-900">{avant === undefined ? apres : `${avant} → ${apres}`}</span>
    </p>
  );
}

const GRILLE_PLANS = "grid grid-cols-[minmax(8rem,1fr)_7rem_7rem_7rem_7rem_6rem] items-center gap-3";

export function ListePlans({ plans }: { plans: Plan[] }) {
  return (
    <div className="mt-4 overflow-x-auto">
      <div className="min-w-[46rem] text-sm">
        <div className={`${GRILLE_PLANS} pb-2 text-neutral-500`}>
          <span>Plan</span>
          <span>Prix par mois</span>
          <span>1er mois</span>
          <span>Ensuite, par mois</span>
        </div>
        {/* La clé contient les montants : la ligne repart de ce qui est vraiment dans la base. */}
        {plans.map((p) => (
          <LignePlan key={[p.id, p.nom, ...CASES_PLAN.map(([c]) => p[c])].join("|")} plan={p} />
        ))}
        <LignePlan />
      </div>
    </div>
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
      <form onSubmit={demander} className={GRILLE_PLANS}>
        <Champ valeur={saisie.nom} changer={changer("nom")} libelle="Nom du plan" placeholder="Nouveau plan" />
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

const GRILLE_PALIERS = "grid grid-cols-[7rem_7rem_7rem_6rem] items-center gap-3";

export function ListePaliers({ paliers }: { paliers: Palier[] }) {
  return (
    <div className="mt-4 overflow-x-auto">
      <div className="min-w-[30rem] text-sm">
        <div className={`${GRILLE_PALIERS} pb-2 text-neutral-500`}>
          <span>Clients validés</span>
          <span>Bonus</span>
        </div>
        {paliers.map((p) => (
          <LignePalier key={`${p.id}|${p.clients}|${p.bonus}`} palier={p} />
        ))}
        <LignePalier />
      </div>
    </div>
  );
}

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
      <form onSubmit={demander} className={GRILLE_PALIERS}>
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
