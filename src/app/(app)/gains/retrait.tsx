"use client";

import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import { Icone } from "@/components/icones";
import { eurCourt } from "@/lib/commissions";
import { annulerDemande, demanderVersement, type EtatDemande } from "./actions";

// Le montant glisse vers sa nouvelle valeur en 280 ms (et change d'un coup si les animations sont coupées).
function useMontant(vise: number) {
  const [vu, setVu] = useState(vise);
  const depart = useRef(vise);
  useEffect(() => {
    const de = depart.current;
    if (de === vise) return;
    const court = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const t0 = performance.now();
    let image = 0;
    const pas = (t: number) => {
      const x = court ? 1 : Math.min(1, Math.max(0, (t - t0) / 280));
      depart.current = x === 1 ? vise : Math.round(de + (vise - de) * (1 - (1 - x) ** 4));
      setVu(depart.current);
      if (x < 1) image = requestAnimationFrame(pas);
    };
    image = requestAnimationFrame(pas);
    return () => cancelAnimationFrame(image);
  }, [vise]);
  return vu;
}

// La carte verte de la cagnotte : le solde, puis « Retirer », avec une confirmation sur place.
export function Retrait({
  disponible,
  prochaine,
  compte,
  manque,
  attente,
  lectureSeule,
}: {
  disponible: number;
  prochaine: string | null;
  compte: string | null;
  manque: boolean;
  attente: { id: string; montant: number } | null;
  lectureSeule: boolean;
}) {
  const [confirme, setConfirme] = useState(false);
  const [montant, setMontant] = useState(String(disponible).replace(".", ","));
  const [autre, setAutre] = useState(false);
  const vu = useMontant(disponible);
  const [annule, annuler] = useTransition();
  const [etat, action, enCours] = useActionState<EtatDemande, FormData>(async (e, f) => {
    const r = await demanderVersement(e, f);
    if (r.statut === "ok") {
      setConfirme(false);
      setAutre(false);
    }
    return r;
  }, { statut: "vide" });
  const aRetirer = Number(montant.replace(/\s/g, "").replace(",", "."));

  return (
    <section className="carte-verte min-h-[400px] flex-[1_1_400px] gap-5!">
      <h1 className="text-xl! font-semibold! tracking-normal!">Disponible maintenant</h1>
      <p className="font-titre text-[clamp(64px,11vw,152px)] leading-[0.95] font-bold tracking-[-0.045em] break-words tabular-nums">{eurCourt(vu)}</p>
      <div aria-live="polite" className="mt-auto flex flex-col gap-4">
        {confirme ? (
          <form action={action} className="entre flex flex-col gap-4">
            <p className="text-lg leading-normal">
              {eurCourt(aRetirer > 0 ? aRetirer : 0)} vers {compte ? `ton compte qui finit par ${compte}` : "ton compte"}. Ta facture est créée toute seule.
            </p>
            {autre ? (
              <label className="flex flex-col gap-2 text-[17px] font-semibold sm:w-60">
                Montant à retirer
                <input inputMode="decimal" autoFocus value={montant} onChange={(e) => setMontant(e.target.value)} className="champ" />
              </label>
            ) : (
              <button type="button" onClick={() => setAutre(true)} className="bouton-lien self-start">
                Retirer un autre montant
              </button>
            )}
            <input type="hidden" name="montant" value={montant} />
            <div className="flex flex-wrap gap-3">
              <button type="submit" disabled={enCours} className="bouton min-h-[60px]! text-lg!">
                {enCours ? "Envoi…" : "Oui, demander le virement"}
              </button>
              <button type="button" disabled={enCours} onClick={() => setConfirme(false)} className="bouton-2 min-h-[60px]!">
                Pas maintenant
              </button>
            </div>
          </form>
        ) : (
          <>
            {attente && (
              <div className="entre flex flex-col gap-2">
                <p className="flex items-center gap-3 text-[19px] font-semibold">
                  <span className="surgit flex size-10 shrink-0 items-center justify-center rounded-[14px] bg-encre text-vert">
                    <Icone nom="coche" />
                  </span>
                  {eurCourt(attente.montant)} demandés à Kylian et Jerem
                </p>
                {!lectureSeule && (
                  <button
                    type="button"
                    disabled={annule}
                    onClick={() =>
                      annuler(async () => {
                        const f = new FormData();
                        f.set("id", attente.id);
                        await annulerDemande(f);
                      })
                    }
                    className="bouton-lien self-start"
                  >
                    {annule ? "Un instant…" : "Annuler la demande"}
                  </button>
                )}
              </div>
            )}
            {prochaine && <p className="text-lg text-encre-douce">{prochaine}</p>}
            {!lectureSeule &&
              disponible > 0 &&
              (manque ? (
                <a href="#facturation" className="bouton bouton-grand self-start">
                  Ajouter mon compte bancaire
                  <Icone nom="droite" />
                </a>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setMontant(String(disponible).replace(".", ","));
                    setConfirme(true);
                  }}
                  className="bouton bouton-grand self-start"
                >
                  Retirer {eurCourt(disponible)}
                </button>
              ))}
            {disponible <= 0 && !attente && !prochaine && (
              <p className="text-lg text-encre-douce">Ta première commission arrive 14 jours après la signature d&apos;un client.</p>
            )}
          </>
        )}
        {etat.statut === "erreur" && !enCours && (
          <p role="alert" className="rounded-2xl bg-danger-fond px-4 py-3 text-base text-danger">
            {etat.message}
          </p>
        )}
      </div>
    </section>
  );
}
