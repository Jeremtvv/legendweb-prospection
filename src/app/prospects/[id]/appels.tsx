"use client";

import { useRouter } from "next/navigation";
import { useActionState, useEffect, useState } from "react";
import { creneauOuvert, libelleMoment, prochainCreneau } from "@/lib/creneaux";
import { telephoneLisible } from "@/lib/fiche";
import { STATUTS_PROSPECT } from "@/lib/recherches";
import { type EtatAppel, noterAppel } from "./actions";

const ETAT_INITIAL: EtatAppel = { statut: "vide" };

// Résultats proposés après un appel, dans l'ordre où on les utilise le plus.
const BOUTONS: { valeur: string; style: string; admin?: boolean }[] = [
  { valeur: "pas_de_reponse", style: "border-neutral-300" },
  { valeur: "a_rappeler", style: "border-neutral-300" },
  { valeur: "interesse", style: "border-emerald-400 text-emerald-800" },
  { valeur: "audit_envoye", style: "border-emerald-400 text-emerald-800" },
  { valeur: "rendez_vous", style: "border-emerald-400 text-emerald-800" },
  { valeur: "client", style: "border-emerald-600 bg-emerald-50 text-emerald-900", admin: true },
  { valeur: "refus", style: "border-neutral-300" },
  { valeur: "hors_cible", style: "border-neutral-300" },
  { valeur: "ne_plus_contacter", style: "border-red-300 text-red-700" },
];

// Petits conseils bienveillants après certains résultats : aucune obligation, juste un rappel.
const CONSEILS: Record<string, string> = {
  a_rappeler:
    "Choisis le moment qui te va, mais n'attends pas trop pour le rappeler : un prospect intéressé peut vite passer à autre chose. Tu peux aussi te programmer une alerte plus bas.",
  pas_de_reponse:
    "Pas de souci, ça arrive souvent. Pense à réessayer un autre jour, l'entreprise était peut-être fermée : il revient tout seul dans tes appels du jour d'ici deux jours ouvrés.",
};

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
// admin : seuls les admins concluent (bouton « Client ») ; l'appelant transmet le prospect.
export function FormulaireAppel({ prospectId, suivant, admin = false }: { prospectId: string; suivant?: string; admin?: boolean }) {
  const router = useRouter();
  const [cle, setCle] = useState(0);
  const [etat, action, enCours] = useActionState(async (precedent: EtatAppel, formData: FormData) => {
    const r = await noterAppel(prospectId, precedent, formData);
    if (r.statut === "ok" && suivant) {
      router.push(suivant);
      return r;
    }
    // Après un enregistrement réussi, on vide la note et la date de rappel.
    if (r.statut === "ok") setCle((c) => c + 1);
    return r;
  }, ETAT_INITIAL);

  return (
    <form key={cle} action={action} className="flex flex-col gap-3">
      <div className="grid gap-3 sm:grid-cols-[2fr_1fr]">
        <label className="flex flex-col gap-1 text-sm">
          Note (facultative)
          <textarea
            name="note"
            rows={2}
            placeholder="Ce qui s'est dit, le prénom de l'interlocuteur…"
            className="rounded-lg border border-neutral-300 px-3 py-2 outline-none focus:border-neutral-900"
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          Rappel prévu (pour « À rappeler »)
          <input
            type="datetime-local"
            name="rappel"
            className="rounded-lg border border-neutral-300 px-3 py-2 outline-none focus:border-neutral-900"
          />
        </label>
      </div>
      <div className="flex flex-wrap gap-2">
        {BOUTONS.filter((b) => admin || !b.admin).map((b) => (
          <button
            key={b.valeur}
            type="submit"
            name="resultat"
            value={b.valeur}
            disabled={enCours}
            onClick={(e) => {
              if (
                b.valeur === "ne_plus_contacter" &&
                !confirm("L'entreprise ne sera plus jamais proposée, même dans une nouvelle recherche. Confirmer ?")
              ) {
                e.preventDefault();
              }
            }}
            className={`rounded-full border px-3 py-1.5 text-sm hover:bg-neutral-50 disabled:opacity-40 ${b.style}`}
          >
            {STATUTS_PROSPECT[b.valeur]}
          </button>
        ))}
      </div>
      {etat.statut === "ok" && !enCours && (
        <p className="text-sm text-green-700">Noté : {STATUTS_PROSPECT[etat.resultat]}.</p>
      )}
      {etat.statut === "ok" && !enCours && CONSEILS[etat.resultat] && (
        <p className="rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-900">{CONSEILS[etat.resultat]}</p>
      )}
      {etat.statut === "erreur" && <p className="text-sm text-red-700">{etat.message}</p>}
    </form>
  );
}
