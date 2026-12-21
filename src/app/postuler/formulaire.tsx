"use client";

import Link from "next/link";
import { useActionState, useEffect, useRef, useState } from "react";
import { DISPONIBILITES, SITUATIONS } from "@/lib/candidatures-libelles";
import { erreurCv } from "@/lib/cv";
import { type EtatCandidature, postuler } from "./actions";

const ETAT_INITIAL: EtatCandidature = { statut: "vide" };
const CHAMP =
  "w-full rounded-xl border border-neutral-300 bg-transparent px-3.5 py-2.5 text-base outline-none transition focus:border-[#c3e99f]";
const SOURCES = ["Un site d'offres d'emploi ou de stages", "Un ami, du bouche-à-oreille", "Les réseaux sociaux", "Autre"];

function Champ({ label, aide, children }: { label: string; aide?: string; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-1.5 text-sm font-medium">
      <span>
        {label}
        {aide && <span className="font-normal text-neutral-500"> {aide}</span>}
      </span>
      {children}
    </label>
  );
}

export function FormulaireCandidature() {
  // Le CV est gardé ici : après une erreur, le navigateur vide le champ, mais pas besoin de le remettre.
  const [cv, setCv] = useState<File | null>(null);
  const [erreurDuCv, setErreurDuCv] = useState<string | null>(null);
  const [etat, action, enCours] = useActionState((precedent: EtatCandidature, formData: FormData) => {
    if (cv) formData.set("cv", cv);
    return postuler(precedent, formData);
  }, ETAT_INITIAL);
  async function choisirCv(e: React.ChangeEvent<HTMLInputElement>) {
    const champ = e.target;
    const fichier = champ.files?.[0];
    if (!fichier) return;
    const souci = await erreurCv(fichier);
    setErreurDuCv(souci);
    setCv(souci ? null : fichier);
    if (souci) champ.value = "";
  }
  // L'heure d'ouverture du formulaire : un robot l'envoie trop vite.
  const ouvertLe = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (ouvertLe.current) ouvertLe.current.value = String(Date.now());
  }, []);

  if (etat.statut === "envoye") {
    return (
      <div className="rounded-2xl border border-[#c3e99f]/40 bg-[#c3e99f]/10 p-8 text-center">
        <p className="text-2xl font-semibold">Merci {etat.prenom} !</p>
        <p className="mt-3 text-neutral-700">
          {etat.deja
            ? "On a déjà ta candidature avec cet email : pas besoin de la renvoyer."
            : "Ta candidature est bien envoyée."}{" "}
          On la lit et on te répond : si elle est retenue, on te contacte pour créer ton accès ; sinon, tu reçois un
          email qui t&apos;explique pourquoi.
        </p>
        <Link href="/" className="mt-6 inline-block text-neutral-600 underline hover:text-neutral-900">
          Revenir à l&apos;accueil
        </Link>
      </div>
    );
  }

  // Les listes ont une « key » : sans elle, React oublie le choix de la personne après une erreur.
  const v = etat.statut === "erreur" ? etat.valeurs : {};
  return (
    <form action={action} className="flex flex-col gap-5 rounded-2xl border border-neutral-200 bg-neutral-50/50 p-6 md:p-8">
      <div className="grid gap-5 md:grid-cols-2">
        <Champ label="Prénom">
          <input name="prenom" required maxLength={80} autoComplete="given-name" defaultValue={v.prenom} className={CHAMP} />
        </Champ>
        <Champ label="Nom">
          <input name="nom" required maxLength={80} autoComplete="family-name" defaultValue={v.nom} className={CHAMP} />
        </Champ>
        <Champ label="Email">
          <input name="email" type="email" required maxLength={200} autoComplete="email" defaultValue={v.email} className={CHAMP} />
        </Champ>
        <Champ label="Téléphone">
          <input name="telephone" type="tel" required maxLength={30} autoComplete="tel" defaultValue={v.telephone} className={CHAMP} />
        </Champ>
        <Champ label="Ville">
          <input name="ville" required maxLength={120} autoComplete="address-level2" defaultValue={v.ville} className={CHAMP} />
        </Champ>
        <Champ label="Ta situation">
          <select key={v.situation} name="situation" required defaultValue={v.situation ?? ""} className={CHAMP}>
            <option value="" disabled>
              Choisir…
            </option>
            {Object.entries(SITUATIONS).map(([cle, libelle]) => (
              <option key={cle} value={cle}>
                {libelle}
              </option>
            ))}
          </select>
        </Champ>
        <Champ label="Le temps que tu peux y passer">
          <select key={v.disponibilite} name="disponibilite" required defaultValue={v.disponibilite ?? ""} className={CHAMP}>
            <option value="" disabled>
              Choisir…
            </option>
            {Object.entries(DISPONIBILITES).map(([cle, libelle]) => (
              <option key={cle} value={cle}>
                {libelle}
              </option>
            ))}
          </select>
        </Champ>
        <Champ label="Comment tu nous as connus" aide="(facultatif)">
          <select key={v.source} name="source" defaultValue={v.source ?? ""} className={CHAMP}>
            <option value="">Choisir…</option>
            {SOURCES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </Champ>
      </div>
      <Champ label="As-tu déjà fait de la vente, du téléphone ou du service client ?" aide="(facultatif)">
        <textarea name="experience" rows={3} maxLength={2000} defaultValue={v.experience} className={CHAMP} />
      </Champ>
      <Champ label="Pourquoi ça t'intéresse ?">
        <textarea name="motivation" rows={4} required minLength={10} maxLength={3000} defaultValue={v.motivation} className={CHAMP} />
      </Champ>

      <div className="flex flex-col gap-1.5">
        <Champ label="Ton CV" aide="(PDF, 4 Mo au maximum)">
          <input
            name="cv"
            type="file"
            accept="application/pdf,.pdf"
            required={!cv}
            onChange={choisirCv}
            aria-describedby="etat-cv"
            className={`${CHAMP} file:mr-3 file:cursor-pointer file:rounded-lg file:border-0 file:bg-[#c3e99f] file:px-3 file:py-1.5 file:text-sm file:font-medium file:text-[#07130e]`}
          />
        </Champ>
        <p id="etat-cv" aria-live="polite" className={`text-sm ${erreurDuCv ? "text-red-800" : "text-neutral-600"}`}>
          {erreurDuCv ?? (cv && `CV prêt à être envoyé : ${cv.name}`)}
        </p>
      </div>

      {/* Piège à robots : invisible pour les humains. */}
      <div aria-hidden className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <label>
          Ne pas remplir
          <input name="site_web" tabIndex={-1} autoComplete="off" />
        </label>
      </div>
      <input type="hidden" name="ouvert_le" ref={ouvertLe} defaultValue="" />

      <label className="flex items-start gap-3 text-sm text-neutral-600">
        <input key={v.accord} name="accord" type="checkbox" required defaultChecked={v.accord === "on"} className="mt-0.5 h-4 w-4 accent-[#c3e99f]" />
        <span>
          J&apos;accepte que Legend Web garde ces informations pour étudier ma candidature. Elles ne servent à rien
          d&apos;autre et je peux demander leur suppression à tout moment.{" "}
          <Link href="/confidentialite" target="_blank" className="underline">
            En savoir plus
          </Link>
        </span>
      </label>

      {etat.statut === "erreur" && <p className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-800">{etat.message}</p>}

      <button
        type="submit"
        disabled={enCours}
        className="rounded-xl bg-[#c3e99f] px-5 py-3 text-base font-medium text-[#07130e] transition hover:bg-[#d5f3b9] disabled:opacity-50"
      >
        {enCours ? "Envoi…" : "Envoyer ma candidature"}
      </button>
    </form>
  );
}
