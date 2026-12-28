"use client";

import { useActionState, useState, useSyncExternalStore, type ReactNode } from "react";
import { ChampMotDePasse } from "@/components/champ-mot-de-passe";
import { Icone } from "@/components/icones";
import { type EtatConnexion, envoyerLien, seConnecter } from "./actions";

const ETAT_INITIAL: EtatConnexion = { statut: "vide" };
// Le message de connexion donné par la page Équipe ouvre directement « Reçois un lien par email ».
const sansSuivi = () => () => {};
const VALIDER = "bouton min-h-[68px]! rounded-[20px]! text-xl!";
const AUTRE = "bouton-2 min-h-[60px]! text-[17px]!";

// À gauche l'accueil et la ligne qui avance quand on remplit, à droite le formulaire.
export function Connexion({ message, bas }: { message: ReactNode; bas: ReactNode }) {
  const premiere = useSyncExternalStore(sansSuivi, () => location.hash === "#premiere-fois", () => false);
  const [choix, setMode] = useState<"mot_de_passe" | "lien" | null>(null);
  const mode = choix ?? (premiere ? "lien" : "mot_de_passe");
  const [bouge, setBouge] = useState(false);
  const [email, setEmail] = useState("");
  const [code, setCode] = useState(false);
  const [parti, setParti] = useState(false);
  const versMode = (m: "mot_de_passe" | "lien") => () => {
    setBouge(true);
    setParti(false);
    setCode(false);
    setMode(m);
  };
  const part = parti ? "100%" : `${[12, 50, 88][(email ? 1 : 0) + (code ? 1 : 0)]}%`;
  return (
    <div className="flex flex-1 flex-wrap">
      <section className="flex min-w-0 flex-[1_1_min(480px,100%)] flex-col justify-between gap-10 p-[clamp(24px,4vw,56px)]">
        <span className="hidden lg:block" />
        <div className="flex flex-col gap-8">
          <h1 className="text-[clamp(44px,6vw,88px)]! leading-[1.02]!">Content de te revoir</h1>
          <div aria-hidden className="relative h-7 max-w-[520px]">
            <span className="absolute inset-x-0 top-[11px] h-1.5 rounded-md bg-actif" />
            <span className="glisse absolute top-[11px] left-0 h-1.5 rounded-md bg-vert" style={{ width: part }} />
            <span className="glisse absolute top-0 -ml-3.5 size-7 rounded-full bg-ambre" style={{ left: part }} />
          </div>
        </div>
        {bas}
      </section>
      <div className="flex min-w-0 flex-[1_1_min(480px,100%)] p-[clamp(16px,2vw,24px)]">
        <div className="carte-verte flex-1 justify-center gap-0! p-[clamp(28px,6vw,96px)]!">
          <div key={mode} className={bouge ? "entre" : ""}>
            {message}
            {mode === "mot_de_passe" ? (
              <ParMotDePasse email={email} setEmail={setEmail} setCode={setCode} versLien={versMode("lien")} />
            ) : (
              <ParLien email={email} setEmail={setEmail} envoye={() => setParti(true)} versMotDePasse={versMode("mot_de_passe")} />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function ChampEmail({ email, setEmail }: { email: string; setEmail: (e: string) => void }) {
  return (
    <label className="flex flex-col gap-2 text-lg font-semibold">
      Email
      <input
        name="email"
        type="email"
        required
        autoComplete="email"
        placeholder="prenom@exemple.fr"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        className="champ min-h-16! text-lg!"
      />
    </label>
  );
}

function Erreur({ etat }: { etat: EtatConnexion }) {
  if (etat.statut !== "erreur") return null;
  return (
    <p role="alert" className="entre rounded-2xl bg-danger-fond px-5 py-4 text-[17px] leading-snug text-danger">
      {etat.message}
    </p>
  );
}

function ParMotDePasse({
  email,
  setEmail,
  setCode,
  versLien,
}: {
  email: string;
  setEmail: (e: string) => void;
  setCode: (plein: boolean) => void;
  versLien: () => void;
}) {
  const [etat, action, enCours] = useActionState(seConnecter, ETAT_INITIAL);
  return (
    <form action={action} className="flex flex-col gap-5">
      <ChampEmail email={email} setEmail={setEmail} />
      <ChampMotDePasse libelle="Mot de passe" name="mot_de_passe" autoComplete="current-password" onChange={(e) => setCode(!!e.target.value)} />
      <Erreur etat={etat} />
      <button type="submit" disabled={enCours} className={VALIDER}>
        {enCours ? "Connexion…" : "Me connecter"}
      </button>
      <button type="button" onClick={versLien} className={AUTRE}>
        Première fois, ou mot de passe oublié
      </button>
    </form>
  );
}

function ParLien({
  email,
  setEmail,
  envoye,
  versMotDePasse,
}: {
  email: string;
  setEmail: (e: string) => void;
  envoye: () => void;
  versMotDePasse: () => void;
}) {
  const [etat, action, enCours] = useActionState(async (avant: EtatConnexion, f: FormData) => {
    const r = await envoyerLien(avant, f);
    if (r.statut === "envoye") envoye();
    return r;
  }, ETAT_INITIAL);
  if (etat.statut === "envoye") {
    return (
      <div role="status" className="entre flex flex-col gap-5">
        <span className="surgit flex size-[72px] items-center justify-center rounded-3xl bg-encre text-vert">
          <Icone nom="email" taille={34} />
        </span>
        <h2 className="text-[44px]! font-bold!">Regarde tes emails</h2>
        <p className="text-lg leading-normal text-encre-douce">
          Si <strong className="break-all text-encre">{etat.email}</strong> fait partie de l&apos;équipe, un lien vient de partir. Ouvre-le
          depuis ce même navigateur : il t&apos;amène à la page où tu choisis ton mot de passe.
        </p>
        <p className="text-lg leading-normal text-encre-douce">
          Rien reçu ? Regarde dans les indésirables, réessaie dans une heure, puis demande à un responsable.
        </p>
        <button type="button" onClick={versMotDePasse} className={`${AUTRE} self-start`}>
          Revenir à la connexion
        </button>
      </div>
    );
  }
  return (
    <form action={action} className="flex flex-col gap-5">
      <h2 className="text-[44px]! leading-[1.02]! font-bold!">Reçois un lien par email</h2>
      <p className="text-lg leading-normal text-encre-douce">Il t&apos;amène à la page où tu choisis ton mot de passe.</p>
      <ChampEmail email={email} setEmail={setEmail} />
      <Erreur etat={etat} />
      <button type="submit" disabled={enCours} className={VALIDER}>
        {enCours ? "Envoi…" : "M'envoyer le lien"}
      </button>
      <button type="button" onClick={versMotDePasse} className={AUTRE}>
        J&apos;ai déjà un mot de passe
      </button>
    </form>
  );
}
