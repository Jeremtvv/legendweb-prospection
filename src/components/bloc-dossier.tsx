import { dateJour } from "@/lib/fiche";
import type { Dossier } from "@/lib/dossier";

// Recherche Google qui ouvre la fiche et les avis de l'entreprise.
export function lienAvis(nom: string, ville: string | null) {
  return `https://www.google.com/search?q=${encodeURIComponent([nom, ville, "avis"].filter(Boolean).join(" "))}`;
}

// Ce qu'on sait du site avant d'appeler : ce qui est bien, ce qui bloque, ce qu'il faudrait changer, les avis.
export function BlocDossier({ dossier: d, nom, ville }: { dossier: Dossier; nom: string; ville: string | null }) {
  return (
    <div className="text-sm">
      <h2 className="text-lg font-semibold">Leur site, avant d&apos;appeler</h2>
      <p className="mt-2 text-base">{d.resume}</p>

      <h3 className="mt-5 font-semibold">Ce qui ne va pas, et ce qu&apos;il faudrait changer</h3>
      <ol className="mt-2 flex flex-col gap-3">
        {d.a_ameliorer.map((a, i) => (
          <li key={i} className="rounded-lg bg-neutral-50 p-4">
            <p className="font-medium">
              {i + 1}. {a.probleme}
            </p>
            <p className="mt-1 text-neutral-700">À changer : {a.changement}</p>
            {a.url && (
              <a href={a.url} target="_blank" rel="noreferrer" className="mt-1 inline-block text-xs text-neutral-500 underline">
                Voir la page
              </a>
            )}
          </li>
        ))}
      </ol>

      <h3 className="mt-5 font-semibold">Ce qu&apos;ils ont déjà bien fait</h3>
      <ul className="mt-2 list-disc pl-5">
        {d.fait.map((f, i) => (
          <li key={i}>{f}</li>
        ))}
      </ul>

      <h3 className="mt-5 font-semibold">Leurs avis Google</h3>
      <p className="mt-2">
        {d.avis ? (
          <>
            <span className="font-medium">
              {d.avis.note.toLocaleString("fr-FR")}/5{d.avis.nombre ? `, ${d.avis.nombre} avis` : ""}
            </span>{" "}
            <span className="text-neutral-500">
              ({d.avis.source}, relevé le {dateJour(d.avis.date)})
            </span>
            {d.avis.themes && <span className="block">{d.avis.themes}</span>}
          </>
        ) : (
          <span className="text-neutral-600">Pas relevés : regarde-les juste avant d&apos;appeler.</span>
        )}{" "}
        <a href={lienAvis(nom, ville)} target="_blank" rel="noreferrer" className="underline">
          Voir les avis sur Google
        </a>
      </p>
      <p className="mt-5 text-xs text-neutral-500">Site relu et vérifié le {dateJour(d.verifie_le)}.</p>
    </div>
  );
}
