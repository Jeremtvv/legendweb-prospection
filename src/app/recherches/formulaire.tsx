"use client";

import { useActionState, useEffect, useMemo, useState } from "react";
import { NICHES, RAYONS_KM, TAILLES, nettoyerMetierLibre, trouverMetier } from "@/lib/metiers";
import { NAF } from "@/lib/naf";
import { dateCourte, zoneEpuisee } from "@/lib/recherches";
import { creerRecherches, type DejaCherche, type EtatRecherche } from "./actions";

type Commune = {
  nom: string;
  code: string;
  codesPostaux?: string[];
  departement?: { code: string; nom: string };
  population?: number;
};

const ETAT_INITIAL: EtatRecherche = { statut: "vide" };

export function FormulaireRecherche() {
  const [choisis, setChoisis] = useState<Set<string>>(new Set());
  const [filtre, setFiltre] = useState("");
  const [commune, setCommuneBrute] = useState<Commune | null>(null);
  // L'alerte « déjà cherché » disparaît dès qu'on change les métiers ou la ville.
  const [alerteVisible, setAlerteVisible] = useState(false);
  const [etat, action, enCours] = useActionState(
    async (precedent: EtatRecherche, formData: FormData) => {
      const r = await creerRecherches(precedent, formData);
      setAlerteVisible(r.statut === "deja");
      // Après un enregistrement réussi, on vide les métiers choisis.
      if (r.statut === "ok") setChoisis(new Set());
      return r;
    },
    ETAT_INITIAL,
  );

  const niches = useMemo(() => {
    const f = sansAccents(filtre.trim());
    if (!f) return NICHES;
    return NICHES.map((n) => ({
      ...n,
      metiers: n.metiers.filter(
        (m) => sansAccents(m.nom).includes(f) || sansAccents(n.nom).includes(f),
      ),
    })).filter((n) => n.metiers.length > 0);
  }, [filtre]);

  // Recherche dans toute la nomenclature NAF (732 activités), par mot ou par code.
  const nafTrouves = useMemo(() => {
    const f = sansAccents(filtre.trim());
    if (f.length < 3) return [];
    const mots = f.split(/\s+/);
    return NAF.filter(([code, libelle]) => {
      const texte = sansAccents(`${code} ${libelle}`);
      return mots.every((m) => texte.includes(m));
    }).slice(0, 30);
  }, [filtre]);

  function setCommune(c: Commune | null) {
    setCommuneBrute(c);
    setAlerteVisible(false);
  }

  // Tous les métiers choisis, visibles même quand le filtre les cache.
  const selection = [...choisis];

  // Le texte tapé peut toujours être ajouté tel quel comme métier libre.
  const libre = nettoyerMetierLibre(filtre);
  const idLibre = libre.length >= 2 ? `libre:${libre}` : null;

  function ajouterLibre() {
    if (!idLibre) return;
    setAlerteVisible(false);
    setChoisis((s) => new Set(s).add(idLibre));
    setFiltre("");
  }

  function basculer(id: string) {
    setAlerteVisible(false);
    setChoisis((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  }

  function basculerNiche(ids: string[]) {
    setAlerteVisible(false);
    setChoisis((s) => {
      const n = new Set(s);
      const tous = ids.every((id) => n.has(id));
      ids.forEach((id) => (tous ? n.delete(id) : n.add(id)));
      return n;
    });
  }

  return (
    <form action={action} className="flex flex-col gap-6">
      <fieldset>
        <legend className="font-medium">1. Métiers</legend>
        <p className="mt-1 text-sm text-neutral-500">
          Choisis un ou plusieurs métiers, ou une famille entière. Une recherche est créée par métier.
        </p>
        {selection.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center gap-2 rounded-lg bg-neutral-50 p-3">
            <span className="text-sm font-medium">Sélection ({selection.length}) :</span>
            {selection.map((id) => (
              <button
                key={id}
                type="button"
                onClick={() => basculer(id)}
                title="Retirer"
                className="rounded-full border border-neutral-900 bg-neutral-900 px-3 py-1 text-left text-sm text-white"
              >
                {trouverMetier(id)?.nom} ✕
              </button>
            ))}
          </div>
        )}
        <input
          type="search"
          value={filtre}
          onChange={(e) => setFiltre(e.target.value)}
          onKeyDown={(e) => {
            // Entrée ajoute le texte comme métier, au lieu d'envoyer le formulaire.
            if (e.key === "Enter") {
              e.preventDefault();
              ajouterLibre();
            }
          }}
          placeholder="Chercher un métier : plombier, avocat, retouche, banque…"
          className="mt-3 w-full rounded-lg border border-neutral-300 px-3 py-2 outline-none focus:border-neutral-900"
        />
        <div className="mt-4 flex flex-col gap-4">
          {niches.map((n) => {
            const ids = n.metiers.map((m) => m.id);
            const tous = ids.every((id) => choisis.has(id));
            return (
              <div key={n.id}>
                <div className="flex items-center gap-3">
                  <h3 className="text-sm font-semibold">{n.nom}</h3>
                  <button
                    type="button"
                    onClick={() => basculerNiche(ids)}
                    className="text-xs text-neutral-500 underline hover:text-neutral-900"
                  >
                    {tous ? "Tout retirer" : "Tout choisir"}
                  </button>
                </div>
                <div className="mt-2 flex flex-wrap gap-2">
                  {n.metiers.map((m) => {
                    const actif = choisis.has(m.id);
                    return (
                      <button
                        key={m.id}
                        type="button"
                        aria-pressed={actif}
                        onClick={() => basculer(m.id)}
                        className={`rounded-full border px-3 py-1 text-sm ${
                          actif
                            ? "border-neutral-900 bg-neutral-900 text-white"
                            : "border-neutral-300 hover:border-neutral-500"
                        }`}
                      >
                        {m.nom}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
          {nafTrouves.length > 0 && (
            <div>
              <h3 className="text-sm font-semibold">Toute la nomenclature des métiers (NAF)</h3>
              <div className="mt-2 flex flex-wrap gap-2">
                {nafTrouves.map(([code, libelle]) => {
                  const id = `naf:${code}`;
                  const actif = choisis.has(id);
                  return (
                    <button
                      key={code}
                      type="button"
                      aria-pressed={actif}
                      onClick={() => basculer(id)}
                      className={`rounded-full border px-3 py-1 text-left text-sm ${
                        actif
                          ? "border-neutral-900 bg-neutral-900 text-white"
                          : "border-neutral-300 hover:border-neutral-500"
                      }`}
                    >
                      {libelle} <span className="opacity-60">{code}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
          {idLibre && !choisis.has(idLibre) && (
            <div>
              <h3 className="text-sm font-semibold">Pas dans la liste ?</h3>
              <button
                type="button"
                onClick={ajouterLibre}
                className="mt-2 rounded-full border border-dashed border-neutral-500 px-3 py-1 text-sm hover:border-neutral-900"
              >
                + Ajouter « {libre} » comme métier
              </button>
            </div>
          )}

        </div>
        {[...choisis].map((id) => (
          <input key={id} type="hidden" name="metier" value={id} />
        ))}
      </fieldset>

      <fieldset className="grid gap-4 sm:grid-cols-[1fr_auto_auto]">
        <legend className="mb-2 font-medium">2. Zone</legend>
        <ChoixCommune commune={commune} onChange={setCommune} />
        <label className="flex flex-col gap-1 text-sm">
          Rayon
          <select
            name="rayon"
            defaultValue="0"
            className="rounded-lg border border-neutral-300 px-3 py-2 outline-none focus:border-neutral-900"
          >
            {RAYONS_KM.map((r) => (
              <option key={r} value={r}>
                {r === 0 ? "Commune seule" : `${r} km autour`}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm">
          Taille
          <select
            name="taille"
            defaultValue="toutes"
            className="rounded-lg border border-neutral-300 px-3 py-2 outline-none focus:border-neutral-900"
          >
            {TAILLES.map((t) => (
              <option key={t.id} value={t.id}>
                {t.nom}
              </option>
            ))}
          </select>
        </label>
        <input
          type="hidden"
          name="commune"
          value={
            commune
              ? JSON.stringify({
                  nom: commune.nom,
                  code: commune.code,
                  codePostal: commune.codesPostaux?.[0],
                  departement: commune.departement?.code,
                  departementNom: commune.departement?.nom,
                })
              : ""
          }
        />
      </fieldset>

      {etat.statut === "deja" && alerteVisible && (
        <AlerteDejaCherche
          ville={etat.ville}
          deja={etat.deja}
          nombre={etat.nombre}
          enCours={enCours}
          chercherAilleurs={() => setCommune(null)}
        />
      )}

      <div className="flex flex-wrap items-center gap-4">
        <button
          type="submit"
          disabled={enCours || choisis.size === 0 || !commune}
          className="rounded-lg bg-neutral-900 px-4 py-2 font-medium text-white disabled:opacity-40"
        >
          {enCours
            ? "Enregistrement…"
            : choisis.size > 1
              ? `Lancer ${choisis.size} recherches`
              : "Lancer la recherche"}
        </button>
        {!enCours && (choisis.size === 0 || !commune) && (
          <p className="text-sm text-neutral-500">
            {choisis.size === 0 && !commune
              ? "Choisis au moins un métier et une ville."
              : choisis.size === 0
                ? "Choisis au moins un métier."
                : "Choisis une ville dans la liste proposée."}
          </p>
        )}
        {etat.statut === "ok" && (
          <p className="text-sm text-green-700">
            {etat.nombre > 1 ? `${etat.nombre} recherches enregistrées.` : "Recherche enregistrée."}
          </p>
        )}
        {etat.statut === "erreur" && <p className="text-sm text-red-700">{etat.message}</p>}
      </div>
    </form>
  );
}

// « Plombier à Clamart, cherché le 08/12 : 53 entreprises, 0 appelées, 0 à rappeler. »
// Trois choix : voir ce qui existe (liens), chercher ailleurs, ou relancer quand même.
function AlerteDejaCherche({
  ville,
  deja,
  nombre,
  enCours,
  chercherAilleurs,
}: {
  ville: string;
  deja: DejaCherche[];
  nombre: number;
  enCours: boolean;
  chercherAilleurs: () => void;
}) {
  const restants = nombre - deja.length;
  return (
    <div role="alert" className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">
      <p className="font-semibold">Déjà cherché à {ville} :</p>
      <ul className="mt-3 flex flex-col gap-3">
        {deja.map((d) => {
          const derniere = d.recherches[0];
          const b = derniere?.bilan;
          return (
            <li key={d.metier}>
              <span className="font-medium">{d.metier}</span>
              {derniere ? (
                <>
                  {" "}: cherché le {dateCourte(derniere.cree_le)}
                  {derniere.auteur_email && ` par ${derniere.auteur_email.split("@")[0]}`}
                  {derniere.rayon_km ? ` (${derniere.rayon_km} km autour)` : ""}
                  {b
                    ? ` : ${b.total} entreprise${b.total > 1 ? "s" : ""}, ${b.appelees} appelée${b.appelees > 1 ? "s" : ""}, ${b.a_rappeler} à rappeler.`
                    : derniere.statut === "terminee"
                      ? " : aucune entreprise trouvée."
                      : " : pas encore terminée."}
                  {zoneEpuisee(b) && (
                    <span className="ml-2 rounded-full bg-neutral-900 px-2 py-0.5 text-xs text-white">
                      Zone épuisée
                    </span>
                  )}
                  {d.recherches.length > 1 && (
                    <span className="text-amber-800"> ({d.recherches.length} recherches en tout)</span>
                  )}
                  {b && b.total > 0 && (
                    <a href={`/recherches/${derniere.id}`} className="ml-2 font-medium underline">
                      Voir les {b.total}
                    </a>
                  )}
                </>
              ) : (
                <>
                  {" "}: jamais cherché ici, mais {d.connues} entreprise{d.connues > 1 ? "s" : ""} de{" "}
                  {ville} déjà connue{d.connues > 1 ? "s" : ""} (trouvée{d.connues > 1 ? "s" : ""} par une
                  recherche voisine).
                </>
              )}
            </li>
          );
        })}
      </ul>
      <div className="mt-4 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={chercherAilleurs}
          className="rounded-lg border border-amber-400 bg-white px-3 py-1.5 font-medium hover:border-amber-700"
        >
          Chercher dans une autre ville
        </button>
        {restants > 0 && (
          <button
            type="submit"
            name="mode"
            value="nouveaux"
            disabled={enCours}
            className="rounded-lg border border-amber-400 bg-white px-3 py-1.5 font-medium hover:border-amber-700 disabled:opacity-40"
          >
            Lancer seulement les {restants} autre{restants > 1 ? "s" : ""} métier{restants > 1 ? "s" : ""}
          </button>
        )}
        <button
          type="submit"
          name="mode"
          value="tous"
          disabled={enCours}
          className="rounded-lg bg-amber-900 px-3 py-1.5 font-medium text-white disabled:opacity-40"
        >
          Relancer quand même
        </button>
      </div>
      <p className="mt-2 text-xs text-amber-800">
        Relancer ne crée pas de doublon : les entreprises déjà connues sont marquées « Déjà connues »,
        seules les nouvelles s&apos;ajoutent.
      </p>
    </div>
  );
}

// Autocomplétion des communes par l'API Géo (gratuite, sans clé) : nom ou code postal.
function ChoixCommune({
  commune,
  onChange,
}: {
  commune: Commune | null;
  onChange: (c: Commune | null) => void;
}) {
  const [texte, setTexte] = useState("");
  const [resultats, setResultats] = useState<Commune[]>([]);
  const [ouvert, setOuvert] = useState(false);
  const [erreur, setErreur] = useState(false);

  const q = texte.trim();
  const actif = !commune && q.length >= 2;

  useEffect(() => {
    if (!actif) return;
    const controleur = new AbortController();
    const minuteur = setTimeout(async () => {
      const params = new URLSearchParams({
        fields: "nom,code,codesPostaux,departement,population",
        limit: "8",
      });
      if (/^\d{5}$/.test(q)) params.set("codePostal", q);
      else {
        params.set("nom", q);
        params.set("boost", "population");
      }
      try {
        const r = await fetch(`https://geo.api.gouv.fr/communes?${params}`, {
          signal: controleur.signal,
        });
        setResultats(r.ok ? await r.json() : []);
        setErreur(!r.ok);
        setOuvert(true);
      } catch (e) {
        if ((e as Error).name !== "AbortError") setErreur(true);
      }
    }, 200);
    return () => {
      clearTimeout(minuteur);
      controleur.abort();
    };
  }, [q, actif]);

  if (commune) {
    return (
      <div className="flex flex-col gap-1 text-sm">
        Ville
        <div className="flex items-center justify-between rounded-lg border border-neutral-900 px-3 py-2">
          <span>
            {commune.nom}{" "}
            <span className="text-neutral-500">
              ({commune.codesPostaux?.[0] ?? commune.departement?.code})
            </span>
          </span>
          <button
            type="button"
            onClick={() => {
              onChange(null);
              setTexte("");
            }}
            className="text-xs text-neutral-500 underline hover:text-neutral-900"
          >
            Changer
          </button>
        </div>
      </div>
    );
  }

  return (
    <label className="relative flex flex-col gap-1 text-sm">
      Ville ou code postal
      <input
        type="text"
        value={texte}
        onChange={(e) => setTexte(e.target.value)}
        onFocus={() => setOuvert(true)}
        placeholder="Évry, 91000…"
        autoComplete="off"
        className="rounded-lg border border-neutral-300 px-3 py-2 outline-none focus:border-neutral-900"
      />
      {erreur && <span className="text-red-700">L&apos;API Géo ne répond pas, réessaie.</span>}
      {actif && ouvert && resultats.length > 0 && (
        <ul className="absolute top-full z-10 mt-1 w-full overflow-hidden rounded-lg border border-neutral-200 bg-white shadow-lg">
          {resultats.map((c) => (
            <li key={c.code}>
              <button
                type="button"
                onClick={() => {
                  onChange(c);
                  setOuvert(false);
                }}
                className="flex w-full justify-between px-3 py-2 text-left hover:bg-neutral-50"
              >
                <span>{c.nom}</span>
                <span className="text-neutral-500">
                  {c.codesPostaux?.[0]} · {c.departement?.nom}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </label>
  );
}

function sansAccents(s: string) {
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}
