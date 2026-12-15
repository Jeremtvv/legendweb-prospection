import { MenuPoints, STYLE_ACTION } from "@/components/menu-points";
import { dateCourte, estSuivie } from "@/lib/recherches";
import { arreterPartage, attribuer, liberer, partager, remettreDuJour, retirerDuJour } from "./actions";

type P = {
  id: string;
  retire_le: string | null;
  partage_le: string | null;
  reserve_a: string | null;
  reserve_jusqu_au: string | null;
};
type Membre = { email: string; nom: string | null };

function Action({ action, id, children, danger }: { action: (f: FormData) => Promise<void>; id: string; children: React.ReactNode; danger?: boolean }) {
  return (
    <form action={action}>
      <input type="hidden" name="id" value={id} />
      <button type="submit" className={`${STYLE_ACTION} ${danger ? "text-red-700" : ""}`}>
        {children}
      </button>
    </form>
  );
}

// Fiche d'un prospect, pour les admins : où il en est (liste du jour, liste partagée) et le menu ⋯.
export function ActionsAdminProspect({ p, membres }: { p: P; membres: Membre[] }) {
  const suivie = estSuivie(p);
  const nom = membres.find((m) => m.email.toLowerCase() === (p.reserve_a ?? "").toLowerCase())?.nom || p.reserve_a;
  const etat = p.retire_le
    ? `Retirée des appels du jour le ${dateCourte(p.retire_le)}`
    : suivie
      ? `Réservée à ${nom} jusqu'au ${dateCourte(p.reserve_jusqu_au!)}`
      : p.partage_le
        ? "Dans la liste partagée, libre"
        : null;
  return (
    <div className="flex items-center gap-2">
      {etat && <span className="text-sm text-neutral-600">{etat}</span>}
      <MenuPoints>
        {!p.partage_le || suivie ? (
          <Action action={partager} id={p.id}>
            Mettre dans la liste partagée
          </Action>
        ) : (
          <Action action={arreterPartage} id={p.id}>
            Retirer de la liste partagée
          </Action>
        )}
        {suivie && (
          <Action action={liberer} id={p.id}>
            Libérer l&apos;entreprise
          </Action>
        )}
        <form action={attribuer} className="flex flex-col gap-2 px-3 py-2">
          <input type="hidden" name="id" value={p.id} />
          <label className="text-xs text-neutral-500" htmlFor={`qui-${p.id}`}>
            Attribuer à
          </label>
          <div className="flex gap-2">
            <select
              id={`qui-${p.id}`}
              name="email"
              defaultValue=""
              required
              className="min-w-0 flex-1 rounded-lg border border-neutral-300 bg-transparent px-2 py-1.5"
            >
              <option value="" disabled>
                Choisir…
              </option>
              {membres.map((m) => (
                <option key={m.email} value={m.email}>
                  {m.nom || m.email}
                </option>
              ))}
            </select>
            <button type="submit" className="rounded-lg bg-neutral-900 px-3 py-1.5 font-medium text-white">
              OK
            </button>
          </div>
        </form>
        {p.retire_le ? (
          <Action action={remettreDuJour} id={p.id}>
            Remettre dans les appels du jour
          </Action>
        ) : (
          <Action action={retirerDuJour} id={p.id} danger>
            Retirer des appels du jour
          </Action>
        )}
      </MenuPoints>
    </div>
  );
}
