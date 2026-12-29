"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { BoutonConfirme, useEnvoi } from "@/components/avis";
import type { PlanSignature } from "@/components/confirmer-signature";
import { Icone } from "@/components/icones";
import { LigneEtapes } from "@/components/ligne";
import { RETRACTATION_JOURS, eurCourt } from "@/lib/commissions";
import { telephoneLisible } from "@/lib/fiche";
import { ETAPES_COURTES, type Relais, rangRelais } from "@/lib/relais";
import { avancerRelais, signerRelais } from "./actions";

export type Dossier = {
  id: string;
  prospectId: string;
  etape: Relais["etape"];
  entreprise: string;
  qui: string;
  telephone: string | null;
  parStagiaire: boolean; // sans commission
  par: string;
  transmis: string;
  retard: string | null;
  pourquoi: string;
  dit: string;
  convenu: string;
  creneau: string | null;
  negocier: boolean;
  maj: string;
  nonLus: number;
};

const GROUPES: { etape: Relais["etape"]; admin: string; appelant: string; toujours: boolean }[] = [
  { etape: "a_conclure", admin: "À rappeler", appelant: "Kylian et Jerem les rappellent", toujours: true },
  { etape: "conclu", admin: "D'accord, à signer", appelant: "D'accord, à signer", toujours: true },
  { etape: "signe", admin: "Signés", appelant: "Signés", toujours: true },
  { etape: "perdu", admin: "Perdus", appelant: "Finalement non", toujours: false },
];
const VISIBLES = 6;

// Les prospects transmis : la liste à gauche, le dossier ouvert à droite. Un appelant lit, un responsable fait avancer.
export function Dossiers({
  dossiers,
  admin,
  plans,
  choisi,
  aujourdhui,
}: {
  dossiers: Dossier[];
  admin: boolean;
  plans: PlanSignature[];
  choisi: string | null;
  aujourdhui: string;
}) {
  const premier = GROUPES.flatMap((g) => dossiers.filter((d) => d.etape === g.etape))[0];
  const [ouvert, setOuvert] = useState(choisi ?? premier?.id);
  const [tout, setTout] = useState<string[]>([]);
  const panneau = useRef<HTMLElement>(null);
  const d = dossiers.find((x) => x.id === ouvert) ?? premier;

  if (!d) {
    return (
      <section className="carte-verte max-w-[860px]">
        <h1>{admin ? "Personne à rappeler pour l'instant" : "Tu n'as encore transmis personne"}</h1>
        <p className="text-xl leading-snug text-encre-douce">
          {admin
            ? "Quand un appelant transmet quelqu'un d'intéressé, son dossier arrive ici avec sa note."
            : "Quand quelqu'un te dit oui, transmets-le : tu suis ici où ça en est, jusqu'à la signature."}
        </p>
        <Link href="/appels/mode" className="bouton bouton-grand self-start">
          <Icone nom="telephone" />
          Appeler
        </Link>
      </section>
    );
  }

  function ouvrir(id: string) {
    setOuvert(id);
    // Sur téléphone, le dossier est sous la liste : on y va.
    if (window.innerWidth < 1024) {
      const doux = !matchMedia("(prefers-reduced-motion: reduce)").matches;
      requestAnimationFrame(() => panneau.current?.scrollIntoView({ behavior: doux ? "smooth" : "auto", block: "start" }));
    }
  }

  return (
    <div className="flex flex-wrap items-start gap-5">
      <nav aria-label="Prospects transmis" className="flex min-w-0 flex-[1_1_320px] flex-col gap-6">
        {GROUPES.map((g) => {
          const l = dossiers.filter((x) => x.etape === g.etape);
          if (!l.length && !g.toujours) return null;
          const entier = tout.includes(g.etape);
          return (
            <div key={g.etape} className="flex flex-col gap-2">
              <h2 className="flex min-h-8 items-center justify-between px-1 text-[17px]! font-semibold">
                {admin ? g.admin : g.appelant}
                <span className="text-doux tabular-nums">{l.length}</span>
              </h2>
              {(entier ? l : l.slice(0, VISIBLES)).map((x) => (
                <button
                  key={x.id}
                  type="button"
                  aria-pressed={x.id === d.id}
                  onClick={() => ouvrir(x.id)}
                  className={`b entre flex min-h-[76px] w-full cursor-pointer flex-col justify-center gap-1 rounded-[22px] border-2 px-5 py-3.5 text-left ${
                    x.id === d.id ? "border-vert bg-actif" : "border-carte bg-carte"
                  }`}
                >
                  <span className="flex items-center gap-2 text-lg leading-tight font-semibold">
                    {x.entreprise}
                    {x.nonLus > 0 && <span className="pastille pastille-ambre">{x.nonLus} message{x.nonLus > 1 ? "s" : ""}</span>}
                  </span>
                  <span className="line-clamp-1 text-[15px] text-doux">
                    {x.etape === "signe" ? `Signé grâce à ${admin ? x.par : "toi"}` : x.etape === "perdu" ? `Perdu, ${x.maj}` : x.convenu}
                  </span>
                </button>
              ))}
              {l.length > VISIBLES && !entier && (
                <button type="button" onClick={() => setTout([...tout, g.etape])} className="bouton-lien self-start px-1">
                  Voir les {l.length - VISIBLES} autres
                </button>
              )}
              {l.length === 0 && (
                <p className="rounded-[22px] border-[1.5px] border-dashed border-bord px-5 py-[18px] text-[15px] text-doux">Personne ici pour l&apos;instant</p>
              )}
            </div>
          );
        })}
      </nav>
      <Detail key={d.id} ref={panneau} d={d} admin={admin} plans={plans} aujourdhui={aujourdhui} />
    </div>
  );
}

function Detail({
  d,
  admin,
  plans,
  aujourdhui,
  ref,
}: {
  d: Dossier;
  admin: boolean;
  plans: PlanSignature[];
  aujourdhui: string;
  ref: React.Ref<HTMLElement>;
}) {
  const [signe, setSigne] = useState(false);
  const enCours = d.etape === "a_conclure" || d.etape === "conclu";
  return (
    <section ref={ref} className="carte entre flex min-w-0 flex-[999_1_560px] scroll-mt-24 flex-col gap-7 p-[clamp(24px,3.4vw,44px)]! lg:min-h-[560px]">
      <div className="flex flex-wrap items-start justify-between gap-5">
        <div className="flex min-w-0 flex-[1_1_300px] flex-col gap-2.5">
          <h1>{d.entreprise}</h1>
          <p className="text-lg text-doux">{d.qui}</p>
          <p className="flex flex-wrap items-center gap-2.5 text-base text-doux">
            Transmis par {admin ? d.par : "toi"} {d.transmis}
            {admin && d.retard && <span className="pastille pastille-ambre">{d.retard}</span>}
            {d.negocier && enCours && <span className="pastille">À convaincre</span>}
          </p>
        </div>
        {admin && d.telephone && (
          <a href={`tel:${d.telephone}`} className="bouton-2 min-h-14! text-lg! text-vert! tabular-nums">
            <Icone nom="telephone" taille={20} />
            {telephoneLisible(d.telephone)}
          </a>
        )}
      </div>

      {d.etape === "perdu" ? (
        <p className="pastille pastille-rouge self-start">Perdu, noté {d.maj}</p>
      ) : (
        <LigneEtapes etapes={ETAPES_COURTES} rang={rangRelais(d.etape)} />
      )}

      {signe && enCours ? (
        <Signature d={d} plans={plans} aujourdhui={aujourdhui} fermer={() => setSigne(false)} />
      ) : (
        <div className="flex flex-1 flex-col gap-7">
          <dl className="grid grid-cols-[repeat(auto-fit,minmax(min(230px,100%),1fr))] gap-x-8 gap-y-6">
            {[
              ["Pourquoi ça l'intéresse", d.pourquoi],
              ["Ce qui s'est dit", d.dit],
              ["Ce qui est convenu", d.convenu],
            ].map(([titre, texte]) => (
              <div key={titre} className="flex flex-col gap-2">
                <dt className="text-[15px] text-doux">{titre}</dt>
                <dd className="text-lg leading-snug break-words whitespace-pre-line">{texte}</dd>
              </div>
            ))}
          </dl>
          {d.creneau && enCours && <p className="text-lg font-semibold text-ambre">Meilleur moment pour l&apos;appeler : {d.creneau}</p>}
          <div className="mt-auto flex flex-wrap items-center gap-3">
            {admin && enCours && (
              <>
                <button type="button" onClick={() => setSigne(true)} className="bouton min-h-16! rounded-[20px]! px-7! text-[19px]!">
                  Noter la signature
                </button>
                {d.etape === "a_conclure" && (
                  <BoutonConfirme
                    action={() => avancerRelais(d.id, "conclu")}
                    libelle="D'accord, reste à signer"
                    titre={`${d.entreprise} est d'accord ?`}
                    oui="Oui, reste à signer"
                    className="bouton-2 min-h-16! rounded-[20px]! text-lg!"
                  >
                    <p>Le dossier passe dans « D&apos;accord, à signer ». Aucune commission n&apos;est créée avant la signature.</p>
                  </BoutonConfirme>
                )}
                <BoutonConfirme
                  action={() => avancerRelais(d.id, "perdu")}
                  libelle="C'est perdu"
                  titre={`Noter ${d.entreprise} comme perdu ?`}
                  oui="Oui, c'est perdu"
                  danger
                  className="b min-h-16 cursor-pointer rounded-[20px] px-5 text-lg font-medium text-doux"
                >
                  <p>{d.par} le verra dans ses rappels. Tu ne pourras pas revenir en arrière ici.</p>
                </BoutonConfirme>
              </>
            )}
            <Link href={`/prospects/${d.prospectId}`} className="bouton-lien px-2">
              Ouvrir sa fiche
            </Link>
            <Link href={`/prospects/${d.prospectId}#conversation`} className="bouton-lien px-2">
              <Icone nom="message" taille={20} />
              {d.nonLus > 0 ? `${d.nonLus} message${d.nonLus > 1 ? "s" : ""} à lire` : admin ? `Écrire à ${d.par}` : "Écrire aux responsables"}
            </Link>
          </div>
        </div>
      )}
    </section>
  );
}

// Le plan signé fixe la commission : rien n'est choisi d'avance, et la phrase dit ce que l'appelant touchera.
function Signature({ d, plans, aujourdhui, fermer }: { d: Dossier; plans: PlanSignature[]; aujourdhui: string; fermer: () => void }) {
  const [planId, setPlanId] = useState("");
  const [le, setLe] = useState(aujourdhui);
  const [oubli, setOubli] = useState(false);
  const { enCours, envoyer } = useEnvoi();
  const plan = plans.find((p) => p.id === planId);
  const jour = (iso: string, plus = 0) => {
    const x = new Date(`${iso}T12:00:00Z`);
    x.setUTCDate(x.getUTCDate() + plus);
    return x.toLocaleDateString("fr-FR", { day: "numeric", month: "long", timeZone: "UTC" });
  };
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!plan) return setOubli(true);
        envoyer(() => signerRelais(d.id, plan.id, le), fermer);
      }}
      className="suivante flex flex-1 flex-col gap-5 rounded-[26px] bg-vert p-[clamp(20px,2.6vw,32px)] text-encre"
    >
      <h2 className="text-[30px]!">Quel plan a été signé ?</h2>
      <div role="group" aria-label="Plan signé" className="grid grid-cols-[repeat(auto-fit,minmax(min(180px,100%),1fr))] gap-3">
        {plans.map((p) => (
          <button
            key={p.id}
            type="button"
            aria-pressed={p.id === planId}
            onClick={() => {
              setPlanId(p.id);
              setOubli(false);
            }}
            className={`b flex min-h-[92px] cursor-pointer flex-col justify-center gap-1 rounded-[20px] border-2 border-encre px-5 py-3.5 text-left ${p.id === planId ? "bg-encre text-vert" : ""}`}
          >
            <span className="text-xl font-semibold">{p.nom}</span>
            <span className="text-base">{eurCourt(p.prix_mensuel)} par mois</span>
          </button>
        ))}
      </div>
      <label className="flex flex-col gap-2 text-[17px] font-semibold sm:w-60">
        Signé le
        <input type="date" required max={aujourdhui} value={le} onChange={(e) => setLe(e.target.value)} className="champ border-encre! bg-[#e1f4cd]! text-encre!" style={{ colorScheme: "light" }} />
      </label>
      <p aria-live="polite" className="min-h-[54px] text-lg leading-normal">
        {plan && le
          ? d.parStagiaire
            ? `${d.par} est stagiaire : pas de commission. Le client est créé tout de suite, et ${d.par} reçoit un message.`
            : `${d.par} touchera ${eurCourt(plan.commission_premier_mois)} le ${jour(le, RETRACTATION_JOURS)}, puis ${eurCourt(plan.commission_mensuelle)} chaque mois. Son client est créé tout de suite, et ${d.par} reçoit un message.`
          : oubli
            ? "Il manque le plan : choisis-en un au-dessus pour confirmer."
            : d.parStagiaire
              ? "Choisis le plan signé."
              : `Choisis un plan pour voir la commission de ${d.par}.`}
      </p>
      <div className="mt-auto flex flex-wrap gap-3">
        <button type="submit" disabled={enCours} className="bouton min-h-[60px]! bg-encre! text-lg! text-vert!">
          {enCours ? "Un instant…" : "Confirmer la signature"}
        </button>
        <button type="button" disabled={enCours} onClick={fermer} className="bouton-2 min-h-[60px]! border-encre! text-encre!">
          Revenir
        </button>
      </div>
    </form>
  );
}
