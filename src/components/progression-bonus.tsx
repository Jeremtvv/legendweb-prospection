import { type Palier, eur, prochainPalier } from "@/lib/commissions";

// « Plus que X clients avant ton bonus de Y € » : barre de progression vers le prochain palier.
export function ProgressionBonus({ valides, paliers }: { valides: number; paliers: Pick<Palier, "clients" | "bonus">[] }) {
  if (paliers.length === 0) return null;
  const p = prochainPalier(valides, paliers);
  if (!p) {
    return <p className="text-sm text-emerald-700">Tous les paliers de bonus sont atteints. Bravo !</p>;
  }
  const precedent = [...paliers].filter((x) => x.clients <= valides).sort((a, b) => b.clients - a.clients)[0]?.clients ?? 0;
  const pourcent = Math.round(((valides - precedent) / (p.clients - precedent)) * 100);
  return (
    <div className="text-sm">
      <p>
        Plus que <span className="font-semibold">{p.manque} client{p.manque > 1 ? "s" : ""}</span> avant ton bonus de{" "}
        <span className="font-semibold text-emerald-700">{eur(Number(p.bonus))}</span> ({valides}/{p.clients} validés).
      </p>
      <div className="mt-2 h-2 w-full rounded-full bg-neutral-200">
        <div className="h-2 rounded-full bg-emerald-600" style={{ width: `${Math.max(3, pourcent)}%` }} />
      </div>
      <p className="mt-1 text-xs text-neutral-500">Un client compte une fois passés les 14 jours de rétractation.</p>
    </div>
  );
}
