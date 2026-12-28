"use client";

import { useEffect, useState } from "react";
import { creneauOuvert, libelleMoment, prochainCreneau } from "@/lib/creneaux";

// La journée d'appel sur une ligne, de 10 h à 20 h, avec la pause de 13 h à 14 h.
// Le point ambre avance avec l'heure. Hors des horaires, on dit quand on pourra appeler.
export function LigneHoraires() {
  const maintenant = useMaintenant();
  const ouvert = maintenant ? creneauOuvert(maintenant) : false;
  const minutes = maintenant ? minutesParis(maintenant) : 0;
  const part = Math.min(100, Math.max(0, ((minutes - 600) / 600) * 100));
  const prochain = maintenant && !ouvert ? prochainCreneau(maintenant) : null;
  return (
    <div className="flex flex-col gap-2 text-[15px] font-medium text-encre-douce">
      <div aria-hidden className="relative h-[58px]">
        <span className="absolute top-2.5 left-0 h-1.5 w-[30%] rounded bg-encre opacity-30" />
        <span className="absolute top-2.5 right-0 left-[40%] h-1.5 rounded bg-encre opacity-30" />
        {ouvert && (
          <>
            <span className="absolute top-2.5 left-0 h-1.5 rounded bg-encre" style={{ width: `${Math.min(part, 30)}%` }} />
            {part > 40 && <span className="absolute top-2.5 left-[40%] h-1.5 rounded bg-encre" style={{ width: `${part - 40}%` }} />}
            <span
              className="surgit absolute top-0 -ml-[13px] size-[26px] rounded-full bg-ambre"
              style={{ left: `clamp(13px, ${part}%, calc(100% - 13px))` }}
            />
          </>
        )}
        <span className="absolute top-9 left-0">10 h</span>
        <span className="absolute top-9 left-[30%] -translate-x-full">13 h</span>
        <span className="absolute top-9 left-[40%]">14 h</span>
        <span className="absolute top-9 right-0">20 h</span>
      </div>
      <p className="min-h-6">
        {maintenant && (ouvert ? `Tu peux appeler jusqu'à ${minutes < 780 ? "13 h" : "20 h"}.` : prochain && `Prochain moment pour appeler : ${libelleMoment(prochain)}.`)}
      </p>
    </div>
  );
}

// La même chose en une étiquette, pour la barre du mode appel.
export function EtiquetteHoraires() {
  const maintenant = useMaintenant();
  if (!maintenant) return <span className="pastille invisible">Tu peux appeler jusqu&apos;à 20 h</span>;
  if (creneauOuvert(maintenant)) {
    return <span className="pastille bg-carte! text-doux!">Tu peux appeler jusqu&apos;à {minutesParis(maintenant) < 780 ? "13 h" : "20 h"}</span>;
  }
  return <span className="pastille pastille-ambre">On n&apos;appelle pas maintenant</span>;
}

// L'heure change : on la relit toutes les 30 secondes. Rien au premier affichage, venu du serveur.
export function useMaintenant() {
  const [maintenant, setMaintenant] = useState<Date | null>(null);
  useEffect(() => {
    const maj = () => setMaintenant(new Date());
    maj();
    const t = setInterval(maj, 30_000);
    return () => clearInterval(t);
  }, []);
  return maintenant;
}

function minutesParis(d: Date) {
  const [h, m] = d.toLocaleTimeString("fr-FR", { timeZone: "Europe/Paris", hour: "2-digit", minute: "2-digit" }).split(":").map(Number);
  return h * 60 + m;
}
