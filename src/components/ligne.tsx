// La ligne des maquettes : ce qui est fait en vert, le point ambre là où on en est.
export function Ligne({ part, vide = false, className = "" }: { part: number; vide?: boolean; className?: string }) {
  const x = `${Math.min(100, Math.max(0, part))}%`;
  return (
    <span aria-hidden className={`relative mr-[10px] block h-5 ${className}`}>
      <span className="absolute inset-x-0 top-2 h-1 rounded bg-actif" />
      <span className="glisse absolute top-2 left-0 h-1 rounded bg-vert" style={{ width: x }} />
      <span className={`glisse absolute top-0 -ml-[10px] size-5 rounded-full ${vide ? "bg-bord" : "bg-ambre"}`} style={{ left: x }} />
    </span>
  );
}

// Les étapes nommées sur une ligne (Appelé, Transmis, D'accord, Signé). rang : l'étape en cours.
export function LigneEtapes({ etapes, rang, className = "" }: { etapes: string[]; rang: number; className?: string }) {
  const n = etapes.length - 1;
  return (
    <ol aria-label={`Étape ${rang + 1} sur ${etapes.length}`} className={`relative mx-9 h-12 ${className}`}>
      <span aria-hidden className="absolute inset-x-0 top-2 h-1 rounded bg-bord" />
      <span aria-hidden className="glisse absolute top-2 left-0 h-1 rounded bg-vert" style={{ width: `${(rang / n) * 100}%` }} />
      {etapes.map((t, k) => (
        <li
          key={t}
          aria-current={k === rang ? "step" : undefined}
          className={`absolute top-0 -ml-10 flex w-20 flex-col items-center gap-2 text-sm ${k <= rang ? "text-clair" : "text-doux"}`}
          style={{ left: `${(k / n) * 100}%` }}
        >
          <span
            aria-hidden
            className={`glisse size-5 rounded-full shadow-[0_0_0_4px_var(--carte)] ${k === rang && k < n ? "bg-ambre" : k <= rang ? "bg-vert" : "bg-bord"}`}
          />
          {t}
        </li>
      ))}
    </ol>
  );
}
