"use client";

import Link from "next/link";
import { startTransition, useActionState, useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Icone } from "@/components/icones";
import { DISPONIBILITES, SITUATIONS } from "@/lib/candidatures-libelles";
import { erreurCv } from "@/lib/cv";
import { type EtatCandidature, postuler } from "./actions";

const SOURCES = ["Un site d'offres d'emploi ou de stages", "Un ami, du bouche-à-oreille", "Les réseaux sociaux", "Autre"];
const VIDE = {
  prenom: "",
  nom: "",
  email: "",
  telephone: "",
  ville: "",
  source: "",
  situation: "",
  disponibilite: "",
  motivation: "",
  experience: "",
  accord: "",
  site_web: "",
};
type Cle = keyof typeof VIDE;

const TITRES = ["On fait connaissance ?", "Combien de temps par semaine ?", "Pourquoi ça t'intéresse ?"];
const SOUS = [
  "Trois petites pages, deux minutes. On répond à tout le monde.",
  "Une idée suffit, tu pourras changer.",
  "Pas besoin d'une lettre de motivation.",
];
// Ce que chaque page vérifie. Le serveur revérifie tout à l'envoi.
const VERIFS: Partial<Record<Cle, (v: string) => string | false>>[] = [
  {
    prenom: (v) => !v && "Il nous faut ton prénom.",
    nom: (v) => !v && "Il nous faut ton nom.",
    email: (v) => !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) && "Il manque une adresse où te répondre.",
    telephone: (v) => v.replace(/\D/g, "").length < 9 && "Il manque un numéro où te joindre.",
    ville: (v) => !v && "Il nous faut ta ville.",
  },
  {
    disponibilite: (v) => !v && "Choisis à peu près combien de temps tu peux y passer.",
    situation: (v) => !v && "Choisis ta situation.",
  },
  {
    motivation: (v) => v.length < 10 && "Dis-nous en quelques mots pourquoi ça t'intéresse.",
    accord: (v) => !v && "Il manque ton accord pour qu'on puisse lire ta candidature.",
  },
];

// Le bouton retour du téléphone passe par l'adresse : « /postuler#2 » est la deuxième page.
const pageDeLAdresse = () => Math.min(Math.max(Number(location.hash.slice(1)) || 1, 1), 3) - 1;

// Trois petites pages, un seul envoi à la fin. Rien n'est perdu quand on revient en arrière ou après une erreur.
export function FormulaireCandidature() {
  const [etat, envoyer, enCours] = useActionState<EtatCandidature, FormData>(postuler, { statut: "vide" });
  const [etape, setEtape] = useState(0);
  const [bouge, setBouge] = useState(false);
  const [v, setV] = useState(VIDE);
  const [vu, setVu] = useState(false);
  const [cv, setCv] = useState<File | null>(null);
  const [erreurDuCv, setErreurDuCv] = useState<string | null>(null);
  const titre = useRef<HTMLHeadingElement>(null);
  // L'heure d'ouverture du formulaire : un robot l'envoie trop vite.
  const ouvertLe = useRef(0);
  useEffect(() => {
    ouvertLe.current = Date.now();
  }, []);
  const rang = etat.statut === "envoye" ? 3 : etape;
  useEffect(() => {
    if (rang === 0 && !bouge) return;
    titre.current?.focus({ preventScroll: true });
    window.scrollTo({ top: 0 });
  }, [rang, bouge]);

  // Le bouton retour (ou avancer) du navigateur change de page dans le formulaire, sans rien effacer.
  const valeurs = useRef(v);
  useEffect(() => {
    valeurs.current = v;
  }, [v]);
  useEffect(() => {
    // Page rechargée : on repart de la première.
    if (location.hash) history.replaceState(null, "", location.pathname + location.search);
    const suivre = () => {
      // Jamais plus loin que la première page mal remplie.
      const bloque = VERIFS.findIndex((page) => (Object.keys(page) as Cle[]).some((c) => page[c]!(valeurs.current[c].trim())));
      setBouge(true);
      setVu(false);
      setEtape(bloque < 0 ? pageDeLAdresse() : Math.min(pageDeLAdresse(), bloque));
    };
    addEventListener("popstate", suivre);
    return () => removeEventListener("popstate", suivre);
  }, []);

  const changer = (c: Cle) => (e: { target: { value: string } }) => setV((x) => ({ ...x, [c]: e.target.value }));
  const souci = (c: Cle) => (vu && VERIFS[etape][c]?.(v[c].trim())) || null;
  const aller = (k: number) => {
    setBouge(true);
    setVu(false);
    setEtape(k);
    history.pushState(null, "", `#${k + 1}`);
  };

  async function choisirCv(e: React.ChangeEvent<HTMLInputElement>) {
    const champ = e.target;
    const fichier = champ.files?.[0];
    if (!fichier) return;
    const probleme = await erreurCv(fichier);
    setErreurDuCv(probleme);
    setCv(probleme ? null : fichier);
    champ.value = "";
  }

  function suite(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (enCours) return;
    const fautes = (Object.keys(VERIFS[etape]) as Cle[]).filter((c) => VERIFS[etape][c]!(v[c].trim()));
    if (fautes.length || (etape === 2 && !cv)) {
      setVu(true);
      const forme = e.currentTarget;
      requestAnimationFrame(() => forme.querySelector<HTMLElement>("[aria-invalid='true'], [data-faux]")?.focus());
      return;
    }
    if (etape < 2) return aller(etape + 1);
    const envoi = new FormData();
    for (const [c, x] of Object.entries(v)) envoi.set(c, x);
    envoi.set("ouvert_le", String(ouvertLe.current || ""));
    envoi.set("cv", cv!);
    startTransition(() => envoyer(envoi));
  }

  const champ = (c: Cle, libelle: string, reste: React.InputHTMLAttributes<HTMLInputElement>) => (
    <Champ libelle={libelle} erreur={souci(c)}>
      <input
        name={c}
        value={v[c]}
        onChange={changer(c)}
        aria-invalid={!!souci(c)}
        className={`champ min-h-[60px]! text-lg! ${souci(c) ? "border-danger!" : ""}`}
        {...reste}
      />
    </Champ>
  );

  return (
    <div className="flex flex-1 flex-col gap-8">
      <div role="img" aria-label={rang < 3 ? `Page ${rang + 1} sur 3` : "Terminé"} className="relative mx-3 h-6">
        <span className="absolute inset-x-0 top-2.5 h-1 rounded bg-actif" />
        <span className="glisse absolute top-2.5 left-0 h-1 rounded bg-vert" style={{ width: `${(rang / 3) * 100}%` }} />
        {[0, 1, 2, 3].map((k) => (
          <span
            key={k}
            className={`absolute top-1.5 -ml-1.5 size-3 rounded-full ${k <= rang ? "bg-vert" : "bg-bord"}`}
            style={{ left: `${(k / 3) * 100}%` }}
          />
        ))}
        <span className="glisse absolute top-0 -ml-3 size-6 rounded-full bg-ambre" style={{ left: `${(rang / 3) * 100}%` }} />
      </div>

      {etat.statut === "envoye" ? (
        <div className="suivante flex flex-col gap-7">
          <h1 ref={titre} tabIndex={-1} className="outline-none">
            Merci {etat.prenom}, {etat.deja ? "on t'a déjà" : "c'est envoyé"}
          </h1>
          <div className="carte-verte gap-[18px]!">
            <span className="surgit flex size-[72px] items-center justify-center rounded-3xl bg-encre text-vert">
              <Icone nom="coche" taille={36} />
            </span>
            <p className="text-[21px] leading-normal">
              {etat.deja && "On a déjà ta candidature avec cet email : pas besoin de la renvoyer. "}
              On te répond dans tous les cas. Si c&apos;est oui, on te contacte pour créer ton compte et tu passes ton premier
              appel. Si c&apos;est non, un email t&apos;explique pourquoi.
            </p>
            <Link href="/" className="bouton min-h-[60px]! self-start">
              Revenir à l&apos;accueil
            </Link>
          </div>
        </div>
      ) : (
        <form key={etape} noValidate onSubmit={suite} className={`flex flex-1 flex-col gap-7 ${bouge ? "suivante" : ""}`}>
          <div className="flex flex-col gap-2.5">
            <h1 ref={titre} tabIndex={-1} className="outline-none">
              {TITRES[etape]}
            </h1>
            <p className="text-lg leading-normal text-doux">{SOUS[etape]}</p>
          </div>

          {etape === 0 && (
            <div className="grid gap-[18px] sm:grid-cols-2">
              {champ("prenom", "Prénom", { maxLength: 80, autoComplete: "given-name", placeholder: "Camille" })}
              {champ("nom", "Nom", { maxLength: 80, autoComplete: "family-name", placeholder: "Durand" })}
              {champ("email", "Email", { type: "email", maxLength: 200, autoComplete: "email", placeholder: "prenom@exemple.fr" })}
              {champ("telephone", "Téléphone", { type: "tel", maxLength: 30, autoComplete: "tel", placeholder: "06 00 00 00 00" })}
              {champ("ville", "Ville", { maxLength: 120, autoComplete: "address-level2", placeholder: "Rennes" })}
              <Champ libelle="Comment tu nous as connus" aide="(facultatif)">
                <select name="source" value={v.source} onChange={changer("source")} className="champ min-h-[60px]! text-lg!">
                  <option value="">Choisir…</option>
                  {SOURCES.map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              </Champ>
              {/* Piège à robots : invisible pour les humains. */}
              <div aria-hidden className="absolute -left-[9999px] h-px w-px overflow-hidden">
                <label>
                  Ne pas remplir
                  <input name="site_web" tabIndex={-1} autoComplete="off" value={v.site_web} onChange={changer("site_web")} />
                </label>
              </div>
            </div>
          )}

          {etape === 1 && (
            <>
              <Choix legende="Temps par semaine" cache valeurs={DISPONIBILITES} choisi={v.disponibilite} erreur={souci("disponibilite")} choisir={(x) => setV({ ...v, disponibilite: x })} />
              <Choix legende="Et ta situation ?" valeurs={SITUATIONS} choisi={v.situation} erreur={souci("situation")} choisir={(x) => setV({ ...v, situation: x })} />
            </>
          )}

          {etape === 2 && (
            <div className="flex flex-col gap-5">
              <Champ libelle="En une ou deux phrases" erreur={souci("motivation")}>
                <textarea
                  name="motivation"
                  rows={4}
                  maxLength={3000}
                  value={v.motivation}
                  onChange={changer("motivation")}
                  aria-invalid={!!souci("motivation")}
                  placeholder="J'aime parler aux gens, et je cherche un travail à mon rythme."
                  className={`champ resize-y text-lg! leading-normal ${souci("motivation") ? "border-danger!" : ""}`}
                />
              </Champ>
              <Champ libelle="Tu as déjà fait de la vente, du téléphone ou de l'accueil ?" aide="(facultatif)">
                <textarea name="experience" rows={2} maxLength={2000} value={v.experience} onChange={changer("experience")} className="champ resize-y text-lg! leading-normal" />
              </Champ>
              <div className="flex flex-col gap-2">
                <div
                  className={`relative flex min-h-[84px] items-center justify-between gap-4 rounded-[22px] border-2 border-dashed px-6 py-3 text-lg font-medium has-[input:focus-visible]:outline-[2.5px] has-[input:focus-visible]:outline-offset-3 has-[input:focus-visible]:outline-ambre ${
                    cv ? "border-vert" : vu || erreurDuCv ? "border-danger" : "border-bord hover:border-vert"
                  }`}
                >
                  <span className="min-w-0 break-words">{cv ? `${cv.name} est prêt` : "Ton CV en PDF, 4\u00a0Mo au maximum"}</span>
                  {cv ? (
                    <button type="button" onClick={() => setCv(null)} className="bouton-lien shrink-0 font-semibold!">
                      Retirer
                    </button>
                  ) : (
                    <>
                      <span className="shrink-0 font-semibold text-vert">Choisir</span>
                      <input
                        type="file"
                        accept="application/pdf,.pdf"
                        aria-label="Ton CV en PDF"
                        aria-describedby="etat-cv"
                        data-faux={vu ? "" : undefined}
                        onChange={choisirCv}
                        className="absolute inset-0 cursor-pointer opacity-0"
                      />
                    </>
                  )}
                </div>
                <p id="etat-cv" role="alert" className="text-base text-danger empty:hidden">
                  {erreurDuCv ?? (vu && !cv ? "Il manque ton CV." : null)}
                </p>
              </div>
              <label className="flex cursor-pointer items-center gap-4 rounded-[18px] py-2 text-[17px] leading-snug">
                <input
                  name="accord"
                  type="checkbox"
                  checked={v.accord === "on"}
                  onChange={(e) => setV({ ...v, accord: e.target.checked ? "on" : "" })}
                  aria-invalid={!!souci("accord")}
                  className="peer sr-only"
                />
                <span
                  aria-hidden
                  className={`glisse flex size-8 shrink-0 items-center justify-center rounded-[11px] text-encre peer-focus-visible:outline-[2.5px] peer-focus-visible:outline-offset-3 peer-focus-visible:outline-ambre ${v.accord ? "bg-vert" : "bg-bord"}`}
                >
                  {v.accord && (
                    <span className="surgit">
                      <Icone nom="coche" taille={20} />
                    </span>
                  )}
                </span>
                <span>
                  J&apos;accepte que Legend Web garde ces informations pour étudier ma candidature. Elles ne servent à rien d&apos;autre et
                  je peux demander leur suppression.{" "}
                  <Link href="/confidentialite" target="_blank" className="underline">
                    En savoir plus
                  </Link>
                </span>
              </label>
              {souci("accord") && (
                <p role="alert" className="entre text-base text-danger">
                  {souci("accord")}
                </p>
              )}
              {etat.statut === "erreur" && !enCours && (
                <p role="alert" className="entre rounded-2xl bg-danger-fond px-5 py-4 text-[17px] text-danger">
                  {etat.message}
                </p>
              )}
            </div>
          )}

          <div className="mt-1 flex flex-wrap items-center gap-3">
            <button type="submit" disabled={enCours} className="bouton min-h-16! rounded-[20px]! px-8! text-[19px]!">
              {enCours ? "Envoi…" : etape === 2 ? "Envoyer ma candidature" : "Continuer"}
            </button>
            {etape > 0 && (
              <button type="button" disabled={enCours} onClick={() => history.back()} className="b min-h-16 cursor-pointer rounded-[20px] px-5 text-lg font-medium">
                Revenir
              </button>
            )}
          </div>
        </form>
      )}
    </div>
  );
}

function Champ({ libelle, aide, erreur, children }: { libelle: string; aide?: string; erreur?: string | null; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <label className="flex flex-col gap-2 text-[17px] font-medium">
        <span>
          {libelle}
          {aide && <span className="font-normal text-doux"> {aide}</span>}
        </span>
        {children}
      </label>
      {erreur && (
        <span role="alert" className="entre text-base text-danger">
          {erreur}
        </span>
      )}
    </div>
  );
}

function Choix({
  legende,
  cache = false,
  valeurs,
  choisi,
  erreur,
  choisir,
}: {
  legende: string;
  cache?: boolean;
  valeurs: Record<string, string>;
  choisi: string;
  erreur: string | null;
  choisir: (cle: string) => void;
}) {
  return (
    <fieldset>
      <legend className={cache ? "sr-only" : "mb-3 text-xl font-semibold"}>{legende}</legend>
      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(280px,100%),1fr))] gap-3">
        {Object.entries(valeurs).map(([cle, libelle], i) => {
          const actif = cle === choisi;
          return (
            <button
              key={cle}
              type="button"
              aria-pressed={actif}
              data-faux={erreur && i === 0 ? "" : undefined}
              onClick={() => choisir(cle)}
              className={`b flex cursor-pointer items-center justify-between gap-3 rounded-[22px] border-2 px-6 py-3 text-left font-semibold ${
                cache ? "min-h-[84px] text-[19px]" : "min-h-16 text-[17px]"
              } ${actif ? "border-vert bg-actif" : "border-bord"}`}
            >
              {libelle}
              <span aria-hidden className={`glisse size-5 shrink-0 rounded-full ${actif ? "bg-ambre" : "bg-actif"}`} />
            </button>
          );
        })}
      </div>
      {erreur && (
        <p role="alert" className="entre mt-3 text-base text-danger">
          {erreur}
        </p>
      )}
    </fieldset>
  );
}
