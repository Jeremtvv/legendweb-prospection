"use client";

import { useActionState, useEffect, useState } from "react";
import { ChoixDate } from "@/components/choix-date";
import { creneauOuvert, libelleMoment, prochainCreneau } from "@/lib/creneaux";
import { telephoneLisible } from "@/lib/fiche";
import { STATUTS_CHAUDS, STATUTS_PROSPECT } from "@/lib/recherches";
import { type EtatAppel, annulerAppel, noterAppel } from "./actions";

const ETAT_INITIAL: EtatAppel = { statut: "vide" };

// D'abord ce qui s'est passé, en un mot ; puis le détail seulement s'il en faut un.
type Choix = "a_rappeler" | "interesse" | "pas_interesse";
const CHOIX: { cle: Choix; texte: string; style: string }[] = [
  { cle: "a_rappeler", texte: "À rappeler", style: "border-amber-400 text-amber-800" },
  { cle: "interesse", texte: "Intéressé", style: "border-emerald-400 text-emerald-800" },
  { cle: "pas_interesse", texte: "Pas intéressé", style: "border-neutral-300" },
];

const CHAUDS = [
  { valeur: "interesse", texte: "Intéressé", aide: "Il veut en savoir plus" },
  { valeur: "audit_envoye", texte: "Lien d'audit envoyé", aide: "Il lance ou regarde son audit" },
  { valeur: "rendez_vous", texte: "Rendez-vous", aide: "Un moment précis est fixé" },
];

const NEGATIFS = [
  { valeur: "refus", texte: "Refus", aide: "Il n'est pas intéressé" },
  { valeur: "hors_cible", texte: "Hors cible", aide: "Entreprise fermée, ou l'offre n'a pas de sens pour elle" },
  { valeur: "ne_plus_contacter", texte: "Ne plus contacter", aide: "Il ne veut plus jamais être appelé" },
];

export function BoutonAppeler({ telephone, bloque }: { telephone: string | null; bloque: boolean }) {
  // L'heure change : on revérifie le créneau toutes les 30 secondes.
  const [maintenant, setMaintenant] = useState<Date | null>(null);
  useEffect(() => {
    const maj = () => setMaintenant(new Date());
    maj();
    const t = setInterval(maj, 30_000);
    return () => clearInterval(t);
  }, []);

  if (bloque) return null;
  if (!telephone) {
    return <p className="text-sm text-neutral-500">Pas encore de téléphone pour appeler.</p>;
  }
  if (!maintenant) return null;
  if (creneauOuvert(maintenant)) {
    return (
      <a
        href={`tel:${telephone}`}
        className="inline-block rounded-lg bg-emerald-700 px-4 py-2 font-medium text-white hover:bg-emerald-800"
      >
        Appeler le {telephoneLisible(telephone)}
      </a>
    );
  }
  const prochain = prochainCreneau(maintenant);
  return (
    <div className="text-sm">
      <span className="inline-block rounded-lg bg-neutral-200 px-4 py-2 font-medium text-neutral-500">
        Appeler le {telephoneLisible(telephone)}
      </span>
      <p className="mt-1 text-neutral-500">
        Hors des créneaux légaux (lundi au vendredi, 10 h-13 h et 14 h-20 h, hors fériés).
        {prochain && ` Prochain créneau : ${libelleMoment(prochain)}.`}
      </p>
    </div>
  );
}

// suivant : en mode appel, l'adresse du prospect suivant, ouverte dès que le résultat est noté.
// chaud : la même adresse, mais qui propose d'abord de transmettre le prospect.
// fixe : en mode appel, le formulaire est dans une barre collée en bas de l'écran. Le détail s'ouvre alors
// au-dessus des boutons, et défile s'il est trop haut.
// admin : seuls les admins peuvent marquer un client ; l'appelant transmet le prospect.
export function FormulaireAppel({
  prospectId,
  suivant,
  chaud,
  fixe = false,
  admin = false,
}: {
  prospectId: string;
  suivant?: string;
  chaud?: string;
  fixe?: boolean;
  admin?: boolean;
}) {
  const [note, setNote] = useState("");
  const [date, setDate] = useState("");
  const [choix, setChoix] = useState<Choix | null>(null);
  const [detail, setDetail] = useState("interesse");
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

  const bouton = "rounded-lg border px-4 py-2.5 text-sm font-medium hover:bg-neutral-50 disabled:opacity-40";
  const defile = fixe ? "max-h-[45dvh] overflow-y-auto" : "";
  const boutons = (
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <button
          type="submit"
          name="resultat"
          value="pas_de_reponse"
          formNoValidate
          disabled={enCours}
          onClick={() => setChoix(null)}
          className={`${bouton} border-neutral-300`}
        >
          Pas de réponse
        </button>
        {CHOIX.map((c) => (
          <button
            key={c.cle}
            type="button"
            aria-expanded={choix === c.cle}
            disabled={enCours}
            onClick={() => setChoix(choix === c.cle ? null : c.cle)}
            className={`${bouton} ${c.style} ${choix === c.cle ? "bg-neutral-100 ring-1 ring-neutral-500" : ""}`}
          >
            {c.texte}
          </button>
        ))}
      </div>
  );
  const detailDuChoix = (
    <>
      {(choix === "interesse" || choix === "a_rappeler") && (
        <div className={`flex flex-col gap-4 rounded-xl bg-neutral-50 p-4 ${defile}`}>
          {choix === "interesse" && (
            <fieldset className="grid gap-2 text-sm sm:grid-cols-3">
              <legend className="mb-2">Où en est-il ?</legend>
              {CHAUDS.map((c) => (
                <label
                  key={c.valeur}
                  className="flex cursor-pointer items-start gap-2 rounded-lg border border-neutral-300 p-3 has-checked:border-emerald-400"
                >
                  <input
                    type="radio"
                    name="detail"
                    value={c.valeur}
                    checked={detail === c.valeur}
                    onChange={() => setDetail(c.valeur)}
                    className="mt-1"
                  />
                  <span>
                    <span className="font-medium">{c.texte}</span>
                    <span className="block text-xs text-neutral-500">{c.aide}</span>
                  </span>
                </label>
              ))}
            </fieldset>
          )}
          <ChoixDate
            nom="rappel"
            libelle={choix === "interesse" ? "Quand le recontactes-tu ?" : "Quand le rappelles-tu ?"}
            valeur={date}
            changer={setDate}
          />
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="submit"
              name="resultat"
              value={choix === "interesse" ? detail : "a_rappeler"}
              disabled={enCours}
              className="rounded-lg bg-emerald-700 px-5 py-2.5 text-sm font-medium text-white hover:bg-emerald-800 disabled:opacity-50"
            >
              {enCours ? "Enregistrement…" : "Enregistrer"}
            </button>
            {choix === "interesse" && !admin && (
              <span className="text-sm text-neutral-500">Ensuite, tu pourras le transmettre aux responsables.</span>
            )}
          </div>
        </div>
      )}

      {choix === "pas_interesse" && (
        <div className={`grid gap-2 rounded-xl bg-neutral-50 p-4 sm:grid-cols-3 ${defile}`}>
          {NEGATIFS.map((n) => (
            <button
              key={n.valeur}
              type="submit"
              name="resultat"
              value={n.valeur}
              disabled={enCours}
              onClick={(e) => {
                if (
                  n.valeur === "ne_plus_contacter" &&
                  !confirm("L'entreprise ne sera plus jamais proposée, même dans une nouvelle recherche. Confirmer ?")
                ) {
                  e.preventDefault();
                }
              }}
              className={`rounded-lg border p-3 text-left text-sm hover:bg-neutral-100 disabled:opacity-40 ${
                n.valeur === "ne_plus_contacter" ? "border-red-300 text-red-700" : "border-neutral-300"
              }`}
            >
              <span className="font-medium">{n.texte}</span>
              <span className="block text-xs text-neutral-500">{n.aide}</span>
            </button>
          ))}
        </div>
      )}
    </>
  );
  return (
    <form action={action} className={`flex flex-col ${fixe ? "gap-3" : "gap-4"}`}>
      <label className="flex flex-col gap-1 text-sm">
        <span className={fixe ? "sr-only" : ""}>Note (facultative)</span>
        <textarea
          name="note"
          rows={fixe ? 1 : 2}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder={fixe ? "Note (facultative)" : "Ce qui s'est dit, le prénom de l'interlocuteur…"}
          className="rounded-lg border border-neutral-300 px-3 py-2 outline-none focus:border-neutral-900"
        />
      </label>

      {fixe ? (
        <>
          {detailDuChoix}
          {boutons}
        </>
      ) : (
        <>
          {boutons}
          {detailDuChoix}
        </>
      )}

      {etat?.statut === "erreur" && <p className="text-sm text-red-700">{etat.message}</p>}
      {etat?.statut === "ok" && !enCours && (
        <p role="status" className="text-sm text-green-700">
          Noté : {STATUTS_PROSPECT[etat.resultat]}.
          {etat.resultat === "pas_de_reponse" && " Il reviendra tout seul dans tes appels du jour."}
        </p>
      )}
    </form>
  );
}

// « Je me suis trompé » : remet la fiche comme avant le dernier appel noté.
// retour : en mode appel, l'adresse où le prospect est proposé à nouveau.
export function AnnulerAppel({ prospectId, retour }: { prospectId: string; retour?: string }) {
  const [erreur, action, enCours] = useActionState(annulerAppel.bind(null, prospectId, retour ?? null), null);
  return (
    <form action={action} className="inline">
      <button type="submit" disabled={enCours} className="text-sm underline disabled:opacity-50">
        {enCours ? "Annulation…" : "Je me suis trompé, annuler"}
      </button>
      {erreur && <span className="ml-2 text-sm text-red-700">{erreur}</span>}
    </form>
  );
}
