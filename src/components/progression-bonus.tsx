import { type Palier, eurCourt, prochainPalier } from "@/lib/commissions";

// « Encore 8 clients avant ton bonus de 50 € » : la ligne des paliers, avec le point ambre là où on en est.
export function ProgressionBonus({ valides, paliers }: { valides: number; paliers: Pick<Palier, "clients" | "bonus">[] }) {
  if (paliers.length === 0) return null;
  const tous = [...paliers].sort((a, b) => a.clients - b.clients);
  const p = prochainPalier(valides, tous);
  // Les paliers sont à égale distance sur la ligne ; le point avance entre deux paliers.
  const faits = tous.filter((x) => x.clients <= valides).length;
  const avant = faits > 0 ? tous[faits - 1].clients : 0;
  const part = p ? ((faits + (valides - avant) / (p.clients - avant)) / tous.length) * 100 : 100;
  return (
    <section className="carte flex min-w-0 flex-[1_1_400px] flex-col gap-5 p-[clamp(24px,4vw,40px)]!">
      <h2 className="text-[32px]!">
        {p ? `Encore ${p.manque} client${p.manque > 1 ? "s" : ""} avant ton bonus de ${eurCourt(Number(p.bonus))}` : "Tous les bonus sont atteints, bravo !"}
      </h2>
      <p className="text-[17px] leading-normal text-doux">
        {p ? `Tu en as ${valides} sur ${p.clients}.` : `Tu as ${valides} clients.`} Un client compte 14 jours après sa signature.
      </p>
      <div
        role="img"
        aria-label={`Paliers de bonus : ${tous.map((x) => `${eurCourt(Number(x.bonus))} à ${x.clients} clients`).join(", ")}`}
        className="relative mt-auto mr-9 h-[150px]"
      >
        <span className="absolute inset-x-0 top-[74px] h-1.5 rounded-md bg-actif" />
        <span className="glisse absolute top-[74px] left-0 h-1.5 rounded-md bg-vert" style={{ width: `${part}%` }} />
        {tous.map((x, k) => (
          <span key={x.clients} className="absolute top-0 -ml-[66px] flex w-[100px] flex-col items-end text-right" style={{ left: `${((k + 1) / tous.length) * 100}%` }}>
            <span className="h-[58px] font-titre text-[clamp(20px,2.4vw,30px)] font-bold">{eurCourt(Number(x.bonus))}</span>
            <span className={`mt-[9px] mr-6 mb-3.5 size-5 rounded-full shadow-[0_0_0_5px_var(--carte)] ${x.clients <= valides ? "bg-vert" : "bg-bord"}`} />
            <span className="text-[15px] whitespace-nowrap text-doux max-[359px]:text-[13px]">{x.clients} clients</span>
          </span>
        ))}
        <span className="surgit absolute top-16 -ml-[13px] size-[26px] rounded-full bg-ambre" style={{ left: `${part}%` }} />
      </div>
    </section>
  );
}
