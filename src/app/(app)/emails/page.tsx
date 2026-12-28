import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { Icone } from "@/components/icones";
import { Ligne } from "@/components/ligne";
import { Squelette } from "@/components/squelette";
import { jourDeParis } from "@/lib/heure";
import { boiteEnvoi } from "@/lib/smtp";
import { createClient } from "@/lib/supabase/server";
import {
  ajouterEmail,
  enregistrerEmail,
  envoyerEmailProspection,
  essayerEmail,
  nePlusEcrire,
  remplirTelephone,
  supprimerEmail,
  trancherEmail,
} from "./actions";
import { Bouton } from "./boutons";

type Email = {
  id: string;
  destinataire: string;
  email: string;
  contexte: string | null;
  sujet: string;
  texte: string;
  statut: "brouillon" | "envoi" | "envoye";
  envoye_le: string | null;
  envoye_par: string | null;
  erreur: string | null;
};

const PAR_JOUR = 20;

const INFOS: Record<string, { texte: string; bien?: boolean }> = {
  ajoute: { texte: "Brouillon ajouté.", bien: true },
  enregistre: { texte: "Brouillon enregistré.", bien: true },
  supprime: { texte: "Brouillon supprimé.", bien: true },
  envoye: { texte: "Email envoyé.", bien: true },
  essai: { texte: "Essai envoyé sur ton adresse. Regarde aussi dans les indésirables.", bien: true },
  numero_mis: { texte: "Numéro ajouté dans les brouillons.", bien: true },
  oppose_note: { texte: "C'est noté : plus aucun email ne partira vers cette adresse.", bien: true },
  essai_rate: { texte: "L'essai n'est pas parti. Vérifie l'adresse et le mot de passe de la boîte dans Vercel." },
  refuse: { texte: "L'email n'est pas parti. Il est resté dans les brouillons, avec la raison." },
  incertain: { texte: "La connexion a coupé pendant l'envoi : l'email est peut-être parti. Il est dans « À vérifier »." },
  a_completer: { texte: "Il reste un champ entre crochets à remplir dans cet email." },
  oppose: { texte: "Cette personne est dans « Ne plus contacter » : l'email n'est pas parti." },
  limite: { texte: `Limite de ${PAR_JOUR} emails par jour atteinte, pour qu'OVH ne bloque pas la boîte. Reprends demain.` },
  absent: { texte: "Cet email n'est plus dans les brouillons : il est peut-être déjà parti." },
  double: { texte: "Cette adresse est déjà dans la liste. On n'écrit jamais deux fois à la même personne." },
  invalide: { texte: "Vérifie l'adresse, l'objet et le texte : il y a un champ vide, trop long ou mal écrit." },
  numero: { texte: "Ce numéro n'a pas l'air bon. Exemple : 06 12 34 56 78." },
  echec: { texte: "Ça n'a pas marché. Réessaie dans un instant." },
};

const quand = (d: string) =>
  new Date(d).toLocaleString("fr-FR", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Paris" });

export default function EmailsPage({ searchParams }: PageProps<"/emails">) {
  return (
    <div className="flex flex-1 flex-col">
      <main className="page">
        <Suspense fallback={<Squelette className="" />}>
          <Contenu searchParams={searchParams} />
        </Suspense>
      </main>
    </div>
  );
}

async function Contenu({ searchParams }: { searchParams: PageProps<"/emails">["searchParams"] }) {
  await connection();
  const [params, supabase] = await Promise.all([searchParams, createClient()]);
  const [{ data, error }, { data: refus }] = await Promise.all([
    supabase
      .from("emails_prospection")
      .select("id, destinataire, email, contexte, sujet, texte, statut, envoye_le, envoye_par, erreur")
      .order("envoye_le", { ascending: false })
      .order("cree_le")
      .limit(1000),
    supabase.from("opposition").select("email").like("email", "%@%"),
  ]);
  const nePlus = new Set((refus ?? []).map((o) => (o.email as string).toLowerCase()));
  if (error) {
    return <p className="rounded-[20px] bg-danger-fond px-5 py-4 text-danger">Lecture impossible : {error.message}</p>;
  }
  const tous = (data ?? []) as Email[];
  const brouillons = tous.filter((m) => m.statut === "brouillon");
  const aVerifier = tous.filter((m) => m.statut === "envoi");
  const envoyes = tous.filter((m) => m.statut === "envoye");
  const boite = boiteEnvoi();
  const jour = jourDeParis();
  const aujourdhui = [...aVerifier, ...envoyes].filter((m) => m.envoye_le && jourDeParis(new Date(m.envoye_le)) === jour).length;
  const info = typeof params.info === "string" ? INFOS[params.info] : undefined;

  const nouveau = params.id === "nouveau" || (!!info && !info.bien && !params.id);
  const m = brouillons.find((x) => x.id === params.id) ?? brouillons[0];
  const n = brouillons.length;

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-4">
        <h1>{n === 0 ? "Plus rien à relire" : `${n} email${n > 1 ? "s" : ""} à relire`}</h1>
        <div className="flex flex-[0_1_380px] flex-col gap-2">
          <p className="text-base text-doux tabular-nums">
            {aujourdhui} parti{aujourdhui > 1 ? "s" : ""} aujourd&apos;hui, sur {PAR_JOUR} au maximum
          </p>
          <Ligne part={Math.min(100, (aujourdhui / PAR_JOUR) * 100)} />
        </div>
      </div>

      {!boite && (
        <p className="rounded-[20px] bg-ambre-fond px-5 py-4 text-ambre">
          La boîte n&apos;est pas encore branchée. Il manque SMTP_UTILISATEUR et SMTP_MOT_DE_PASSE dans Vercel. Tu peux déjà
          relire et modifier les brouillons.
        </p>
      )}
      {info && (
        <p role="status" className={`entre rounded-[20px] px-5 py-4 ${info.bien ? "bg-actif text-vert" : "bg-danger-fond text-danger"}`}>
          {info.texte}
        </p>
      )}

      {brouillons.some((x) => x.texte.includes("[téléphone]")) && (
        <form action={remplirTelephone} className="carte flex flex-wrap items-end gap-3">
          <label className="flex flex-[0_1_420px] flex-col gap-2 text-base font-medium">
            Le numéro à mettre dans tous les brouillons
            <input name="numero" type="tel" required placeholder="06 12 34 56 78" className={CHAMP} />
          </label>
          <Bouton>Mettre dans les emails</Bouton>
        </form>
      )}

      {aVerifier.length > 0 && (
        <section className="flex flex-col gap-3">
          <h2>À vérifier</h2>
          <p className="text-base text-doux">
            L&apos;envoi n&apos;a pas été confirmé. Demande à la personne ou attends sa réponse avant de le renvoyer.
          </p>
          <ul className="flex flex-col gap-3">
            {aVerifier.map((x) => (
              <li key={x.id} id={`e-${x.id}`} className="scroll-mt-28 rounded-[28px] bg-ambre-fond p-6">
                <Resume m={x} />
                <form action={trancherEmail} className="mt-4 flex flex-wrap gap-3">
                  <input type="hidden" name="id" value={x.id} />
                  <button name="parti" value="oui" className="bouton">
                    Il est parti
                  </button>
                  <button name="parti" value="non" className="bouton-2">
                    Il n&apos;est pas parti, remettre en brouillon
                  </button>
                </form>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="flex flex-col gap-5 lg:flex-row lg:items-start">
        <nav aria-label="Brouillons" className="order-last flex min-w-0 flex-col gap-2 lg:order-none lg:w-[360px] lg:shrink-0">
          {brouillons.map((x) => {
            const actif = !nouveau && x.id === m?.id;
            return (
              <Link
                key={x.id}
                href={`/emails?id=${x.id}`}
                aria-current={actif ? "true" : undefined}
                className={`b flex min-h-20 flex-col justify-center gap-1 rounded-[22px] border-2 px-5 py-3.5 ${actif ? "border-vert bg-actif" : "border-carte bg-carte"}`}
              >
                <span className="text-lg leading-tight font-semibold">{x.destinataire}</span>
                <span className="line-clamp-1 text-[15px] text-doux">{x.sujet}</span>
              </Link>
            );
          })}
          <Link href="/emails?id=nouveau" className="bouton-lien self-start px-1">
            <Icone nom="plus" taille={20} />
            Écrire un nouvel email
          </Link>
        </nav>
        {nouveau ? (
          <form action={ajouterEmail} className={CARTE_FORMULAIRE}>
            <h2>Nouvel email</h2>
            <Champs />
            <div className="flex flex-wrap items-center gap-3">
              <Bouton plein>Ajouter aux brouillons</Bouton>
              <Link href="/emails" className="bouton-lien px-2">
                Revenir
              </Link>
            </div>
          </form>
        ) : m ? (
          <Brouillon key={m.id} m={m} branchee={!!boite} />
        ) : (
          <section className="carte-verte min-w-0 flex-1 justify-center lg:min-h-[420px]">
            <h2 className="t-hero">Tout est relu</h2>
            <p className="text-[19px] leading-normal text-encre-douce">Les réponses arrivent dans la boîte habituelle{boite ? `, ${boite}` : ""}.</p>
          </section>
        )}
      </div>

      {envoyes.length > 0 && (
        <details className="carte" open={envoyes.some((x) => x.id === params.id && params.info !== "envoye")}>
          <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3">
            <h2>Déjà envoyés</h2>
            <span className="pastille">{envoyes.length}</span>
          </summary>
          <ul className="mt-3 divide-y divide-actif">
            {envoyes.map((x) => (
              <li key={x.id} id={`e-${x.id}`} className="flex scroll-mt-28 flex-wrap items-start justify-between gap-4 py-5">
                <div className="min-w-0 flex-[1_1_320px]">
                  <Resume m={x} />
                </div>
                {nePlus.has(x.email) ? (
                  <span className="pastille">Ne veut plus d&apos;email</span>
                ) : (
                  <form action={nePlusEcrire}>
                    <input type="hidden" name="id" value={x.id} />
                    <Bouton question={`Ne plus jamais écrire à ${x.destinataire} ?`}>Ne plus contacter</Bouton>
                  </form>
                )}
              </li>
            ))}
          </ul>
        </details>
      )}
    </>
  );
}

const CHAMP = "champ w-full";
const ETIQUETTE = "flex min-w-0 flex-col gap-2 text-base font-medium";
const CARTE_FORMULAIRE = "entre carte flex min-w-0 flex-1 scroll-mt-28 flex-col gap-[18px] p-[clamp(24px,3vw,36px)]!";

function Resume({ m }: { m: Email }) {
  return (
    <>
      <p className="text-lg font-semibold">{m.destinataire}</p>
      <p className="text-[15px] break-words text-doux">
        {m.email}
        {m.envoye_le && `, le ${quand(m.envoye_le)}`}
        {m.envoye_par && `, par ${m.envoye_par}`}
      </p>
      <details className="mt-2 text-base">
        <summary className="cursor-pointer text-doux">{m.sujet}</summary>
        <p className="mt-2 leading-normal whitespace-pre-line">{m.texte}</p>
      </details>
    </>
  );
}

function Brouillon({ m, branchee }: { m: Email; branchee: boolean }) {
  return (
    <div id={`e-${m.id}`} className={CARTE_FORMULAIRE}>
      {m.erreur && <p className="rounded-2xl bg-ambre-fond px-[18px] py-3.5 text-ambre">Dernier essai : {m.erreur}</p>}
      {/* La clé remet les champs à jour quand le brouillon a changé en base. */}
      <form key={`${m.email}${m.sujet}${m.texte}`} action={enregistrerEmail} className="flex flex-col gap-[18px]">
        <input type="hidden" name="id" value={m.id} />
        <Champs m={m} />
        <div className="flex flex-wrap gap-3">
          <Bouton action={envoyerEmailProspection} inactif={!branchee} plein question={`Envoyer cet email à ${m.destinataire} ?`}>
            Envoyer à {m.destinataire}
          </Bouton>
          <Bouton action={essayerEmail} inactif={!branchee}>
            M&apos;envoyer un essai
          </Bouton>
          <Bouton>Garder pour plus tard</Bouton>
        </div>
      </form>
      <form action={supprimerEmail}>
        <input type="hidden" name="id" value={m.id} />
        <Bouton discret question={`Supprimer le brouillon pour ${m.destinataire} ?`}>
          Supprimer ce brouillon
        </Bouton>
      </form>
    </div>
  );
}

function Champs({ m }: { m?: Email }) {
  return (
    <>
      <label className={ETIQUETTE}>
        <span>
          Vu sur son site <span className="font-normal text-doux">(pour vous, pas envoyé)</span>
        </span>
        <input name="contexte" maxLength={1000} defaultValue={m?.contexte ?? ""} className={`${CHAMP} border-actif! bg-actif!`} />
      </label>
      <div className="grid gap-3.5 sm:grid-cols-2">
        <label className={ETIQUETTE}>
          Pour
          <input name="destinataire" required maxLength={160} defaultValue={m?.destinataire} className={CHAMP} />
        </label>
        <label className={ETIQUETTE}>
          Son adresse
          <input name="email" type="email" required maxLength={200} defaultValue={m?.email} className={CHAMP} />
        </label>
      </div>
      <label className={ETIQUETTE}>
        Objet
        <input name="sujet" required maxLength={200} defaultValue={m?.sujet} className={CHAMP} />
      </label>
      <label className={ETIQUETTE}>
        Texte
        <textarea name="texte" required rows={11} maxLength={10000} defaultValue={m?.texte} className={`${CHAMP} resize-y leading-[1.55]`} />
      </label>
    </>
  );
}
