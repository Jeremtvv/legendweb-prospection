"use client";

import { useActionState, useEffect, useMemo, useState } from "react";
import { Icone } from "@/components/icones";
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
  const [rayon, setRayon] = useState(0);
  const [tous, setTous] = useState(false);
  const [oubli, setOubli] = useState<"metier" | "ville" | null>(null);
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
    setOubli(null);
    setCommuneBrute(c);
    setAlerteVisible(false);
  }

  // Tous les métiers choisis, visibles même quand le filtre les cache.
  const selection = [...choisis];

  // Le texte tapé peut toujours être ajouté tel quel comme métier libre.
  const libre = nettoyerMetierLibre(filtre);
  const idLibre = libre.length >= 2 ? `libre:${libre}` : null;

  // Ce que propose la liste sous le champ : nos métiers d'abord, puis la nomenclature, puis le texte tel quel.
  const propositions: Proposition[] = [
    ...niches.flatMap((n) => n.metiers.map((m) => ({ valeur: m.id, texte: m.nom, aide: n.nom }))).slice(0, 6),
    ...nafTrouves.slice(0, 4).map(([code, libelle]) => ({ valeur: `naf:${code}`, texte: libelle, aide: code })),
    ...(idLibre ? [{ valeur: idLibre, texte: `Chercher « ${libre} »`, aide: "tel quel" }] : []),
  ].filter((p) => !choisis.has(p.valeur));

  function ajouter(id: string) {
    setOubli(null);
    setAlerteVisible(false);
    setChoisis((s) => new Set(s).add(id));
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
    <form
      action={action}
      onSubmit={(e) => {
        const manque = choisis.size === 0 ? "metier" : !commune ? "ville" : null;
        if (!manque) return;
        e.preventDefault();
        setOubli(manque);
        document.getElementById(manque === "metier" ? "champ-metier" : "champ-ville")?.focus();
      }}
      className="carte-verte relative z-[5] gap-6!"
    >
      <h1 className="sm:text-[60px]!">Qui <span className="whitespace-nowrap">veux-tu</span> appeler ?</h1>
      <div className="flex flex-wrap items-start gap-4">
        <Combo
          id="champ-metier"
          nom="Métier"
          texte={filtre}
          changer={setFiltre}
          exemple={choisis.size ? "Ajouter un autre métier…" : "Plombier, coiffeur…"}
          propositions={propositions}
          prendre={ajouter}
          rien="Aucun métier trouvé. Essaie un mot plus court."
        >
          {selection.length > 0 && (
            <span className="flex flex-wrap gap-2">
              {selection.map((id) => (
                <button key={id} type="button" onClick={() => basculer(id)} aria-label={`Retirer ${trouverMetier(id)?.nom}`} className="b entre flex min-h-11 cursor-pointer items-center gap-2 rounded-[14px] bg-encre px-4 text-left text-base font-medium text-vert">
                  {trouverMetier(id)?.nom}
                  <Icone nom="croix" taille={16} />
                </button>
              ))}
            </span>
          )}
        </Combo>
        <ChoixCommune commune={commune} onChange={setCommune} />
        <fieldset className="min-w-0 flex-[1_1_320px]">
          <legend className="mb-2 text-[17px] font-semibold">Autour</legend>
          <div className="relative grid h-16 rounded-[18px] bg-[#a9d480] p-1.5" style={{ gridTemplateColumns: `repeat(${RAYONS_KM.length}, minmax(0, 1fr))` }}>
            <span
              aria-hidden
              className="glisse absolute inset-y-1.5 left-1.5 rounded-[13px] bg-encre"
              style={{
                width: `calc((100% - 12px) / ${RAYONS_KM.length})`,
                transform: `translateX(${(RAYONS_KM as readonly number[]).indexOf(rayon) * 100}%)`,
              }}
            />
            {RAYONS_KM.map((r) => (
              <button
                key={r}
                type="button"
                aria-pressed={rayon === r}
                onClick={() => setRayon(r)}
                className={`b relative cursor-pointer text-base font-semibold whitespace-nowrap max-[359px]:text-[14px] ${rayon === r ? "text-vert" : ""}`}
              >
                {r} km
              </button>
            ))}
          </div>
        </fieldset>
      </div>

      {oubli && (
        <p role="alert" className="entre text-[17px] font-semibold">
          {oubli === "metier" ? "Il manque le métier : choisis-en un dans la liste." : "Il manque la ville : choisis-la dans la liste."}
        </p>
      )}
      {etat.statut === "deja" && alerteVisible && (
        <AlerteDejaCherche ville={etat.ville} deja={etat.deja} nombre={etat.nombre} enCours={enCours} chercherAilleurs={() => setCommune(null)} />
      )}

      <div className="flex flex-wrap items-center gap-x-6 gap-y-4">
        <button type="submit" disabled={enCours} className="bouton min-h-16! flex-[1_1_220px] rounded-[18px]! text-[19px]! sm:max-w-80">
          <Icone nom="loupe" taille={22} />
          {enCours ? "Un instant…" : choisis.size > 1 ? `Lancer ${choisis.size} recherches` : "Chercher"}
        </button>
        <label className="flex items-center gap-3 text-base font-semibold">
          Taille
          <select name="taille" defaultValue="toutes" className="champ min-h-12! py-0!">
            {TAILLES.map((t) => (
              <option key={t.id} value={t.id}>
                {t.nom}
              </option>
            ))}
          </select>
        </label>
        <button type="button" aria-expanded={tous} onClick={() => setTous(!tous)} className="bouton-lien">
          {tous ? "Cacher les métiers" : "Voir tous les métiers"}
        </button>
        <span role="status" className="text-[17px] font-semibold">
          {etat.statut === "ok" && !enCours && `C'est parti : ${etat.nombre > 1 ? `${etat.nombre} recherches lancées` : "recherche lancée"}. Suis-la juste en dessous.`}
        </span>
        {etat.statut === "erreur" && !enCours && (
          <p role="alert" className="w-full rounded-2xl bg-danger-fond px-4 py-3 text-base text-danger">
            {etat.message}
          </p>
        )}
      </div>

      <div className="tiroir" data-ouvert={tous} inert={!tous}>
        <div className="flex flex-col gap-5">
          {NICHES.map((n) => {
            const ids = n.metiers.map((m) => m.id);
            return (
              <div key={n.id}>
                <div className="flex items-center gap-4">
                  <h2 className="t-petit">{n.nom}</h2>
                  <button type="button" onClick={() => basculerNiche(ids)} className="bouton-lien">
                    {ids.every((id) => choisis.has(id)) ? "Tout retirer" : "Tout choisir"}
                  </button>
                </div>
                <div className="mt-1 flex flex-wrap gap-2">
                  {n.metiers.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      aria-pressed={choisis.has(m.id)}
                      onClick={() => basculer(m.id)}
                      className={`b min-h-11 cursor-pointer rounded-[14px] border-[1.5px] border-encre px-4 text-base ${choisis.has(m.id) ? "bg-encre text-vert" : ""}`}
                    >
                      {m.nom}
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {selection.map((id) => (
        <input key={id} type="hidden" name="metier" value={id} />
      ))}
      <input type="hidden" name="rayon" value={rayon} />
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
    </form>
  );
}

type Proposition = { valeur: string; texte: string; aide: string };

// Un champ avec sa liste de propositions, au clavier (flèches, Entrée, Échap) comme à la souris.
function Combo({
  id,
  nom,
  texte,
  changer,
  exemple,
  propositions,
  prendre,
  rien,
  children,
}: {
  id: string;
  nom: string;
  texte: string;
  changer: (t: string) => void;
  exemple: string;
  propositions: Proposition[];
  prendre: (valeur: string) => void;
  rien?: string;
  children?: React.ReactNode;
}) {
  const [ouvert, setOuvert] = useState(false);
  const [rang, setRang] = useState(0);
  const sel = Math.min(rang, propositions.length - 1);
  function choisir(p: Proposition) {
    prendre(p.valeur);
    setOuvert(false);
    setRang(0);
  }
  return (
    <div className="relative flex min-w-0 flex-[2_1_260px] flex-col gap-2">
      <label htmlFor={id} className="text-[17px] font-semibold">
        {nom}
      </label>
      <input
        id={id}
        role="combobox"
        aria-expanded={ouvert}
        aria-controls={`${id}-liste`}
        aria-activedescendant={ouvert && sel >= 0 ? `${id}-${sel}` : undefined}
        aria-autocomplete="list"
        autoComplete="off"
        value={texte}
        placeholder={exemple}
        onChange={(e) => {
          changer(e.target.value);
          setOuvert(true);
          setRang(0);
        }}
        onFocus={() => setOuvert(true)}
        onBlur={() => setOuvert(false)}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            setOuvert(true);
            setRang(Math.min(Math.max(0, sel + (e.key === "ArrowDown" ? 1 : -1)), Math.max(0, propositions.length - 1)));
          } else if (e.key === "Enter") {
            // Entrée prend la proposition, au lieu d'envoyer le formulaire.
            if (ouvert && propositions[sel] && texte.trim()) {
              e.preventDefault();
              choisir(propositions[sel]);
            }
          } else if (e.key === "Escape") setOuvert(false);
        }}
        className="champ h-16 w-full rounded-[18px]! text-xl! font-medium"
      />
      {ouvert && (propositions.length > 0 || (rien && texte.trim())) && (
        <ul id={`${id}-liste`} role="listbox" aria-label={nom} className="entre absolute inset-x-0 top-[104px] z-10 max-h-[60vh] overflow-y-auto rounded-[20px] bg-encre p-2 text-clair shadow-[0_18px_40px_rgb(0_0_0/0.45)]">
          {propositions.map((p, k) => (
            <li
              key={p.valeur}
              id={`${id}-${k}`}
              role="option"
              aria-selected={k === sel}
              onMouseDown={(e) => {
                e.preventDefault();
                choisir(p);
              }}
              onMouseEnter={() => setRang(k)}
              className={`flex min-h-12 cursor-pointer items-center justify-between gap-3 rounded-[14px] px-3.5 py-2 text-[17px] ${k === sel ? "bg-actif" : ""}`}
            >
              <span className="min-w-0">{p.texte}</span>
              <span className="shrink-0 text-[15px] text-doux">{p.aide}</span>
            </li>
          ))}
          {propositions.length === 0 && <li className="p-3.5 text-base text-doux">{rien}</li>}
        </ul>
      )}
      {children}
    </div>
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
    <div role="alert" className="entre rounded-3xl bg-encre p-6 text-base text-clair">
      <p className="text-lg font-semibold text-ambre">Déjà cherché à {ville} :</p>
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
                    <span className="pastille ml-2 bg-actif! text-clair!">
                      Zone épuisée
                    </span>
                  )}
                  {d.recherches.length > 1 && (
                    <span className="text-doux"> ({d.recherches.length} recherches en tout)</span>
                  )}
                  {b && b.total > 0 && (
                    <a href={`/recherches/${derniere.id}`} className="ml-2 font-medium text-vert! underline">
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
          className="bouton-2 border-bord! text-clair!"
        >
          Chercher dans une autre ville
        </button>
        {restants > 0 && (
          <button
            type="submit"
            name="mode"
            value="nouveaux"
            disabled={enCours}
            className="bouton-2 border-bord! text-clair!"
          >
            Lancer seulement les {restants} autre{restants > 1 ? "s" : ""} métier{restants > 1 ? "s" : ""}
          </button>
        )}
        <button
          type="submit"
          name="mode"
          value="tous"
          disabled={enCours}
          className="bouton bg-vert! text-encre!"
        >
          Relancer quand même
        </button>
      </div>
      <p className="mt-3 text-[15px] text-doux">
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
      } catch (e) {
        if ((e as Error).name !== "AbortError") setErreur(true);
      }
    }, 200);
    return () => {
      clearTimeout(minuteur);
      controleur.abort();
    };
  }, [q, actif]);

  const nomme = (c: Commune) => c.codesPostaux?.[0] ?? c.departement?.code ?? "";
  return (
    <Combo
      id="champ-ville"
      nom="Ville ou code postal"
      texte={commune ? commune.nom : texte}
      changer={(t) => {
        // Retoucher la ville choisie, c'est en chercher une autre.
        if (commune) onChange(null);
        setTexte(t);
      }}
      exemple="Clamart, 92140…"
      propositions={actif ? resultats.map((c) => ({ valeur: c.code, texte: c.nom, aide: [nomme(c), c.departement?.nom].filter(Boolean).join(", ") })) : []}
      prendre={(code) => {
        const c = resultats.find((x) => x.code === code);
        if (!c) return;
        onChange(c);
        setTexte(c.nom);
      }}
    >
      {erreur && <span className="text-base font-medium">La liste des villes ne répond pas. Réessaie dans un instant.</span>}
      {commune && <span className="text-base text-encre-douce">{[nomme(commune), commune.departement?.nom].filter(Boolean).join(", ")}</span>}
    </Combo>
  );
}

function sansAccents(s: string) {
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}
