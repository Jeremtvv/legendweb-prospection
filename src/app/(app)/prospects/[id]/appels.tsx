"use client";

import { startTransition, useActionState, useState, type ReactNode } from "react";
import { Icone } from "@/components/icones";
import { useMaintenant } from "@/components/ligne-horaires";
import { creneauOuvert, jourOuvreDans, libelleMoment, prochainCreneau } from "@/lib/creneaux";
import { telephoneLisible } from "@/lib/fiche";
import { heureDeParis, momentParle } from "@/lib/heure";
import { STATUTS_CHAUDS, STATUTS_PROSPECT } from "@/lib/recherches";
import { type EtatAppel, annulerAppel, noterAppel } from "./actions";

const ETAT_INITIAL: EtatAppel = { statut: "vide" };

type Choix = "a_rappeler" | "interesse" | "pas_interesse" | "note";
const CHOIX: { cle: Choix; texte: string; encre: string }[] = [
  { cle: "a_rappeler", texte: "À rappeler", encre: "text-ambre" },
  { cle: "interesse", texte: "Intéressé", encre: "text-vert" },
  { cle: "pas_interesse", texte: "Pas intéressé", encre: "text-clair" },
];

const CHAUDS = [
  { valeur: "interesse", texte: "Il veut en savoir plus", aide: "Il est intéressé" },
  { valeur: "audit_envoye", texte: "Lien d'audit envoyé", aide: "Il lance ou regarde son audit" },
  { valeur: "rendez_vous", texte: "Rendez-vous fixé", aide: "Un moment précis est prévu" },
];

const NEGATIFS = [
  { valeur: "refus", texte: "Refus", aide: "Il n'est pas intéressé" },
  { valeur: "hors_cible", texte: "Hors cible", aide: "Entreprise fermée, ou pas concernée" },
];

const RACCOURCIS: [string, number][] = [
  ["Demain", 1],
  ["Dans 2 jours", 2],
  ["Dans une semaine", 5],
];

// grand : le gros bouton de la carte verte, en mode appel.
export function BoutonAppeler({ telephone, bloque, grand = false }: { telephone: string | null; bloque: boolean; grand?: boolean }) {
  // L'heure change : on revérifie le créneau toutes les 30 secondes.
  const maintenant = useMaintenant();

  if (bloque) return null;
  if (!telephone) return <p className="text-base">Pas encore de téléphone pour appeler.</p>;
  const forme = `bouton tabular-nums whitespace-nowrap ${grand ? "min-h-[76px]! w-full rounded-[22px]! px-3! text-[21px]!" : "bouton-grand max-[359px]:px-3! max-[359px]:text-base!"}`;
  const texte = (
    <>
      <Icone nom="telephone" taille={24} />
      Appeler {telephoneLisible(telephone)}
    </>
  );
  if (!maintenant) return <span className={`${forme} invisible`}>{texte}</span>;
  if (creneauOuvert(maintenant)) {
    return (
      <a href={`tel:${telephone}`} className={forme}>
        {texte}
      </a>
    );
  }
  const prochain = prochainCreneau(maintenant);
  return (
    <div className="flex flex-col gap-2 text-base">
      <span aria-disabled className={`${forme} pointer-events-none opacity-50`}>
        {texte}
      </span>
      <p>
        On appelle du lundi au vendredi, de 10 h à 13 h et de 14 h à 20 h, hors jours fériés.
        {prochain && ` Prochain moment : ${libelleMoment(prochain)}.`}
      </p>
    </div>
  );
}

// D'abord ce qui s'est passé, en un mot ; puis le détail seulement s'il en faut un.
// suivant : en mode appel, l'adresse du prospect suivant, ouverte dès que le résultat est noté.
// chaud : la même adresse, mais qui propose d'abord de transmettre le prospect.
// fixe : en mode appel, la barre est collée en bas de l'écran et le détail s'ouvre au-dessus des boutons.
// admin : seuls les admins peuvent marquer un client ; l'appelant transmet le prospect.
export function FormulaireAppel({
  prospectId,
  suivant,
  chaud,
  fixe = false,
  admin = false,
  dernier,
}: {
  prospectId: string;
  suivant?: string;
  chaud?: string;
  fixe?: boolean;
  admin?: boolean;
  dernier?: ReactNode;
}) {
  const [note, setNote] = useState("");
  const [date, setDate] = useState("");
  const [choix, setChoix] = useState<Choix | null>(null);
  // Le contenu du tiroir reste en place pendant qu'il se referme.
  const [montre, setMontre] = useState<Choix>("a_rappeler");
  const [detail, setDetail] = useState("interesse");
  const [sur, setSur] = useState(false);
  const [parti, setParti] = useState<string | null>(null);
  const [etat, action, enCours] = useActionState(async (precedent: EtatAppel, formData: FormData) => {
    const estChaud = STATUTS_CHAUDS.includes(String(formData.get("resultat")));
    const r = await noterAppel(prospectId, (estChaud && !admin ? chaud : suivant) ?? null, precedent, formData);
    // Après un enregistrement réussi, on vide tout ; en cas d'erreur, rien n'est perdu.
    if (r?.statut === "ok") {
      setNote("");
      setDate("");
      setChoix(null);
    }
    return r;
  }, ETAT_INITIAL);

  function noter(resultat: string, rappel = "") {
    if (enCours) return;
    const f = new FormData();
    f.set("resultat", resultat);
    f.set("note", note);
    f.set("rappel", rappel);
    setParti(resultat);
    startTransition(() => action(f));
  }
  function ouvrir(c: Choix) {
    setSur(false);
    if (choix === c) return setChoix(null);
    setMontre(c);
    setChoix(c);
  }

  const carte = "b flex min-h-[68px] flex-[1_1_190px] cursor-pointer flex-col items-start justify-center gap-0.5 rounded-[18px] px-5 py-2.5 text-left disabled:opacity-50";
  const aDater = montre === "interesse" ? detail : "a_rappeler";
  const isoDate = date ? heureDeParis(date) : null;

  const tiroir = (
    <div className="tiroir" data-ouvert={!!choix} inert={!choix}>
      <div>
        <div
          key={montre}
          className={`entre flex flex-col gap-4 px-1 ${fixe ? "max-h-[52dvh] overflow-y-auto pt-1 pb-4" : "pt-5 pb-1"}`}
        >
          {montre === "interesse" && (
            <fieldset disabled={enCours} className="flex flex-wrap gap-3">
              <legend className="mb-2 text-base text-doux">Où en est-il ?</legend>
              {CHAUDS.map((c) => (
                <button
                  key={c.valeur}
                  type="button"
                  aria-pressed={detail === c.valeur}
                  onClick={() => setDetail(c.valeur)}
                  className={`${carte} border-2 ${detail === c.valeur ? "border-vert bg-actif" : "border-bord"}`}
                >
                  <span className="text-[17px] font-semibold">{c.texte}</span>
                  <span className="text-[15px] text-doux">{c.aide}</span>
                </button>
              ))}
            </fieldset>
          )}

          {(montre === "interesse" || montre === "a_rappeler") && (
            <fieldset disabled={enCours} className="flex flex-wrap items-end gap-3">
              <legend className="mb-2 text-base text-doux">
                {montre === "interesse" ? "Quand le recontactes-tu ?" : "Quand le rappelles-tu ?"}
              </legend>
              {RACCOURCIS.map(([texte, n]) => {
                const v = jourOuvreDans(n);
                return (
                  <button
                    key={n}
                    type="button"
                    onClick={() => noter(aDater, v)}
                    className={`${carte} ${montre === "interesse" ? "bg-vert text-encre hover:bg-vert-clair" : "bg-actif hover:bg-bord"}`}
                  >
                    <span className="text-[17px] font-semibold">{texte}</span>
                    <span className={`text-[15px] ${montre === "interesse" ? "text-encre-douce" : "text-doux"}`}>
                      {momentParle(heureDeParis(v)!)}
                    </span>
                  </button>
                );
              })}
              <div className="flex flex-[2_1_300px] flex-col gap-1.5">
                <label htmlFor={`rappel-${prospectId}`} className="text-[15px] text-doux">
                  Ou un autre moment
                </label>
                <span className="flex gap-2">
                  <input
                    id={`rappel-${prospectId}`}
                    type="datetime-local"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="champ min-w-0 flex-1"
                  />
                  <button type="button" disabled={!date} onClick={() => noter(aDater, date)} className="bouton-2 min-h-[52px]! text-vert!">
                    Valider
                  </button>
                </span>
              </div>
              {isoDate && !creneauOuvert(new Date(isoDate)) && (
                <p className="w-full text-[15px] text-ambre">
                  Ce moment est hors des horaires d&apos;appel (lundi au vendredi, 10 h à 13 h et 14 h à 20 h, hors jours fériés).
                </p>
              )}
            </fieldset>
          )}

          {montre === "pas_interesse" && (
            <fieldset disabled={enCours} className="flex flex-wrap gap-3">
              <legend className="mb-2 text-base text-doux">Pourquoi non ?</legend>
              {NEGATIFS.map((n) => (
                <button key={n.valeur} type="button" onClick={() => noter(n.valeur)} className={`${carte} bg-actif hover:bg-bord`}>
                  <span className="text-[17px] font-semibold">{n.texte}</span>
                  <span className="text-[15px] text-doux">{n.aide}</span>
                </button>
              ))}
              <button
                type="button"
                onClick={() => (sur ? noter("ne_plus_contacter") : setSur(true))}
                className={`${carte} ${sur ? "bg-danger text-encre" : "bg-danger-fond text-danger"}`}
              >
                <span className="text-[17px] font-semibold">{sur ? "Oui, plus jamais" : "Ne plus contacter"}</span>
                <span className="text-[15px]">
                  {sur ? "Appuie encore : elle ne sera plus jamais proposée" : "Il ne veut plus jamais être appelé"}
                </span>
              </button>
            </fieldset>
          )}

          <label className="flex flex-col gap-1.5 text-[15px] text-doux">
            Note (facultative)
            <textarea
              rows={1}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Ce qui s'est dit, son prénom…"
              className="champ field-sizing-content"
            />
          </label>
        </div>
      </div>
    </div>
  );

  const bouton =
    "b flex min-h-[60px] cursor-pointer items-center justify-center gap-3 rounded-[20px] border-2 px-3 text-[17px] font-semibold disabled:opacity-60 sm:min-h-[68px] sm:text-lg";
  const boutons = (
    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 sm:gap-3">
      <button type="button" disabled={enCours} onClick={() => noter("pas_de_reponse")} className={`${bouton} border-bord bg-fond hover:bg-actif`}>
        {enCours && parti === "pas_de_reponse" ? "Un instant…" : "Pas de réponse"}
      </button>
      {CHOIX.map((c) => (
        <button
          key={c.cle}
          type="button"
          aria-expanded={choix === c.cle}
          disabled={enCours}
          onClick={() => ouvrir(c.cle)}
          className={`${bouton} ${c.encre} ${choix === c.cle ? "border-vert bg-actif" : "border-bord bg-fond hover:bg-actif"}`}
        >
          {c.texte}
        </button>
      ))}
    </div>
  );

  return (
    <div>
      <div className="mb-2 flex min-h-11 flex-wrap items-center justify-between gap-x-4 gap-y-1 text-[17px]">
        {dernier && !choix ? (
          dernier
        ) : (
          <>
            <h2 className="t-petit text-lg!">{fixe ? "Comment ça s'est passé ?" : "Noter un appel"}</h2>
            <button type="button" aria-expanded={choix === "note"} onClick={() => ouvrir("note")} className="bouton-lien">
              {note ? "Voir ma note" : "Ajouter une note"}
            </button>
          </>
        )}
      </div>
      {fixe ? (
        <>
          {tiroir}
          {boutons}
        </>
      ) : (
        <>
          {boutons}
          {tiroir}
        </>
      )}
      {enCours && parti !== "pas_de_reponse" && (
        <p role="status" className="mt-3 text-base text-doux">
          Enregistrement…
        </p>
      )}
      {etat?.statut === "erreur" && !enCours && (
        <p role="alert" className="mt-3 text-base text-danger">
          {etat.message}
        </p>
      )}
      {etat?.statut === "ok" && !enCours && (
        <p role="status" className="mt-3 text-base text-vert">
          Noté : {STATUTS_PROSPECT[etat.resultat]}.
          {etat.resultat === "pas_de_reponse" && " Il reviendra tout seul dans tes appels du jour."}
        </p>
      )}
    </div>
  );
}

// « Je me suis trompé » : remet la fiche comme avant le dernier appel noté.
// retour : en mode appel, l'adresse où le prospect est proposé à nouveau.
export function AnnulerAppel({ prospectId, retour }: { prospectId: string; retour?: string }) {
  const [erreur, action, enCours] = useActionState(annulerAppel.bind(null, prospectId, retour ?? null), null);
  return (
    <form action={action} className="inline">
      <button type="submit" disabled={enCours} className="bouton-lien">
        {enCours ? "Annulation…" : "Je me suis trompé, annuler"}
      </button>
      {erreur && <span className="ml-2 text-base text-danger">{erreur}</span>}
    </form>
  );
}
