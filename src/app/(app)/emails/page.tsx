import { Suspense } from "react";
import { connection } from "next/server";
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
      <main className="mx-auto w-full max-w-4xl flex-1 p-6 md:p-10">
        <h1 className="text-2xl font-semibold">Emails</h1>
        <p className="mt-1 text-neutral-600">
          Relis un email, puis envoie-le. Chaque adresse ne reçoit qu&apos;un seul email.
        </p>
        <Suspense fallback={<Squelette className="mt-8" />}>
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
    return <p className="mt-8 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-800">Lecture impossible : {error.message}</p>;
  }
  const tous = (data ?? []) as Email[];
  const brouillons = tous.filter((m) => m.statut === "brouillon");
  const aVerifier = tous.filter((m) => m.statut === "envoi");
  const envoyes = tous.filter((m) => m.statut === "envoye");
  const boite = boiteEnvoi();
  const jour = jourDeParis();
  const aujourdhui = [...aVerifier, ...envoyes].filter((m) => m.envoye_le && jourDeParis(new Date(m.envoye_le)) === jour).length;
  const info = typeof params.info === "string" ? INFOS[params.info] : undefined;

  return (
    <>
      {boite ? (
        <p className="mt-4 text-sm text-neutral-500">
          Envoyés depuis {boite} · {aujourdhui} sur {PAR_JOUR} aujourd&apos;hui
        </p>
      ) : (
        <p className="mt-4 rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-800">
          La boîte n&apos;est pas encore branchée. Il manque SMTP_UTILISATEUR et SMTP_MOT_DE_PASSE dans Vercel. Tu peux déjà
          relire et modifier les brouillons.
        </p>
      )}
      {info && (
        <p className={`mt-4 rounded-lg px-4 py-3 text-sm ${info.bien ? "bg-emerald-50 text-emerald-800" : "bg-amber-50 text-amber-800"}`}>
          {info.texte}
        </p>
      )}

      {brouillons.some((m) => m.texte.includes("[téléphone]")) && (
        <form action={remplirTelephone} className="mt-6 flex flex-wrap items-end gap-3 rounded-2xl border border-neutral-200 p-5">
          <label className="flex flex-col gap-1 text-sm font-medium">
            Le numéro de Kylian, pour tous les brouillons
            <input name="numero" type="tel" required placeholder="06 12 34 56 78" className={CHAMP} />
          </label>
          <Bouton>Mettre dans les emails</Bouton>
        </form>
      )}

      {aVerifier.length > 0 && (
        <section className="mt-8">
          <h2 className="font-semibold">À vérifier</h2>
          <p className="mt-1 text-sm text-neutral-500">
            L&apos;envoi n&apos;a pas été confirmé. Demande à la personne ou attends sa réponse avant de le renvoyer.
          </p>
          <ul className="mt-3 flex flex-col gap-3">
            {aVerifier.map((m) => (
              <li key={m.id} id={`e-${m.id}`} className="scroll-mt-28 rounded-2xl border border-amber-500/40 p-5">
                <Resume m={m} />
                <form action={trancherEmail} className="mt-4 flex flex-wrap gap-2">
                  <input type="hidden" name="id" value={m.id} />
                  <button name="parti" value="oui" className={BORD}>
                    Il est parti
                  </button>
                  <button name="parti" value="non" className={BORD}>
                    Il n&apos;est pas parti, remettre en brouillon
                  </button>
                </form>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="mt-8">
        <h2 className="font-semibold">
          À relire <span className="font-normal text-neutral-500">({brouillons.length})</span>
        </h2>
        {brouillons.length === 0 && <p className="mt-2 text-neutral-500">Aucun brouillon.</p>}
        <ul className="mt-3 flex flex-col gap-3">
          {brouillons.map((m) => (
            <Brouillon key={m.id} m={m} branchee={!!boite} ouvert={params.id === m.id} />
          ))}
        </ul>
        <details className="mt-3 rounded-2xl border border-neutral-200 p-5" open={!!info && !info.bien && !params.id}>
          <summary className="cursor-pointer font-medium">Écrire un nouvel email</summary>
          <form action={ajouterEmail} className="mt-4 flex flex-col gap-3">
            <Champs />
            <div>
              <Bouton plein>Ajouter aux brouillons</Bouton>
            </div>
          </form>
        </details>
      </section>

      <section className="mt-8">
        <h2 className="font-semibold">
          Envoyés <span className="font-normal text-neutral-500">({envoyes.length})</span>
        </h2>
        {envoyes.length === 0 && <p className="mt-2 text-neutral-500">Rien n&apos;est encore parti.</p>}
        <ul className="mt-3 flex flex-col gap-3">
          {envoyes.map((m) => (
            <li key={m.id} id={`e-${m.id}`} className="scroll-mt-28 rounded-2xl border border-neutral-200 p-5">
              <Resume m={m} />
              {nePlus.has(m.email) ? (
                <p className="mt-3 text-sm text-neutral-500">Ne veut plus être contacté.</p>
              ) : (
                <form action={nePlusEcrire} className="mt-3">
                  <input type="hidden" name="id" value={m.id} />
                  <Bouton question={`Ne plus jamais écrire à ${m.destinataire} ?`}>Ne plus contacter</Bouton>
                </form>
              )}
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}

const CHAMP = "rounded-lg border border-neutral-300 bg-transparent px-3 py-2 text-sm font-normal";
const BORD = "rounded-lg border border-neutral-300 px-3 py-2 text-sm hover:bg-neutral-50";

function Resume({ m }: { m: Email }) {
  return (
    <>
      <p className="font-semibold">{m.destinataire}</p>
      <p className="text-sm text-neutral-500">
        {m.email}
        {m.envoye_le && ` · le ${quand(m.envoye_le)}`}
        {m.envoye_par && ` par ${m.envoye_par}`}
      </p>
      <details className="mt-2 text-sm">
        <summary className="cursor-pointer text-neutral-600">{m.sujet}</summary>
        <p className="mt-2 whitespace-pre-line text-neutral-800">{m.texte}</p>
      </details>
    </>
  );
}

function Brouillon({ m, branchee, ouvert }: { m: Email; branchee: boolean; ouvert: boolean }) {
  return (
    <li id={`e-${m.id}`} className="scroll-mt-28 rounded-2xl border border-neutral-200 p-5">
      <details open={ouvert}>
        <summary className="cursor-pointer">
          <span className="font-semibold">{m.destinataire}</span>{" "}
          <span className="text-sm text-neutral-500">{m.sujet}</span>
        </summary>
        {m.erreur && <p className="mt-3 rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-800">Dernier essai : {m.erreur}</p>}
        {/* La clé remet les champs à jour quand le brouillon a changé en base. */}
        <form key={`${m.email}${m.sujet}${m.texte}`} action={enregistrerEmail} className="mt-4 flex flex-col gap-3">
          <input type="hidden" name="id" value={m.id} />
          <Champs m={m} />
          <div className="flex flex-wrap gap-2">
            <Bouton>Enregistrer</Bouton>
            <Bouton action={essayerEmail} inactif={!branchee}>
              M&apos;envoyer un essai
            </Bouton>
            <Bouton action={envoyerEmailProspection} inactif={!branchee} plein question={`Envoyer cet email à ${m.destinataire} ?`}>
              Envoyer
            </Bouton>
          </div>
        </form>
        <form action={supprimerEmail} className="mt-3">
          <input type="hidden" name="id" value={m.id} />
          <Bouton question={`Supprimer le brouillon pour ${m.destinataire} ?`}>Supprimer</Bouton>
        </form>
      </details>
    </li>
  );
}

function Champs({ m }: { m?: Email }) {
  return (
    <>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="flex flex-col gap-1 text-sm font-medium">
          Pour qui
          <input name="destinataire" required maxLength={160} defaultValue={m?.destinataire} className={CHAMP} />
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium">
          Son adresse
          <input name="email" type="email" required maxLength={200} defaultValue={m?.email} className={CHAMP} />
        </label>
      </div>
      <label className="flex flex-col gap-1 text-sm font-medium">
        <span>
          Vu sur son site <span className="font-normal text-neutral-500">(pour vous, pas envoyé)</span>
        </span>
        <input name="contexte" maxLength={1000} defaultValue={m?.contexte ?? ""} className={CHAMP} />
      </label>
      <label className="flex flex-col gap-1 text-sm font-medium">
        Objet
        <input name="sujet" required maxLength={200} defaultValue={m?.sujet} className={CHAMP} />
      </label>
      <label className="flex flex-col gap-1 text-sm font-medium">
        Texte
        <textarea name="texte" required rows={m ? 18 : 10} maxLength={10000} defaultValue={m?.texte} className={CHAMP} />
      </label>
    </>
  );
}
