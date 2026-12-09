import { dateCourte } from "@/lib/recherches";
import { CHALEURS, type Relais } from "@/lib/relais";

// La note de l'appelant, telle que les admins la lisent avant de rappeler.
export function NoteRelais({ r }: { r: Relais }) {
  return (
    <dl className="grid gap-2 text-sm sm:grid-cols-[10rem_1fr]">
      <dt className="text-neutral-500">Chaleur</dt>
      <dd className="font-medium">{CHALEURS[r.chaleur]}</dd>
      <dt className="text-neutral-500">Pourquoi</dt>
      <dd className="whitespace-pre-line">{r.pourquoi}</dd>
      <dt className="text-neutral-500">Résumé de l&apos;appel</dt>
      <dd className="whitespace-pre-line">{r.resume}</dd>
      <dt className="text-neutral-500">Convenu</dt>
      <dd className="whitespace-pre-line">{r.convenu}</dd>
      {r.creneau && (
        <>
          <dt className="text-neutral-500">À rappeler</dt>
          <dd>{dateCourte(r.creneau)}</dd>
        </>
      )}
    </dl>
  );
}
