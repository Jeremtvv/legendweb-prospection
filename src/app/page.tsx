import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { Hero, Questions } from "@/components/accueil-public";
import { BoutonAction, PiedDePage } from "@/components/entete-public";
import { Icone } from "@/components/icones";
import { ROBOTS_PAGE_PUBLIQUE } from "@/lib/indexation";
import { estMembreConnecte } from "@/lib/session";

export const metadata: Metadata = {
  title: "Legend Web — Devenir appelant",
  description: "L'espace des appelants de Legend Web : appelle des entreprises, propose un audit gratuit, touche une commission.",
  robots: ROBOTS_PAGE_PUBLIQUE,
};

const ETAPES = [
  {
    titre: "Tu choisis qui appeler",
    texte: "Un métier, une ville : l'outil te donne les entreprises, et regarde ce qui empêche leur site d'être bien trouvé.",
  },
  {
    titre: "Tu appelles",
    texte: "Un texte écrit pour chaque entreprise s'affiche pendant l'appel. Tu proposes l'audit gratuit, rien d'autre.",
  },
  {
    titre: "On conclut, tu es payé",
    texte: "L'équipe rappelle les intéressés et s'occupe de la signature. Le client reste le tien.",
  },
];

const AVANTAGES = [
  { titre: "À distance", texte: "De chez toi ou d'ailleurs, avec un téléphone et un ordinateur." },
  { titre: "Tes horaires", texte: "Tu t'organises comme tu veux, aux heures d'appel autorisées." },
  { titre: "Payé à la commission", texte: "Une à la signature, puis une chaque mois où le client reste abonné." },
  { titre: "Des bonus par paliers", texte: "Plus tu signes de clients, plus tu en débloques." },
];

const QUESTIONS = [
  {
    q: "Faut-il de l'expérience ?",
    r: "Non. Il faut être à l'aise au téléphone et avoir envie d'apprendre. Les guides et le texte préparé pour chaque entreprise t'aident à démarrer.",
  },
  {
    q: "Quel est le statut ?",
    r: "Tu travailles en indépendant, comme apporteur d'affaires. Pour être payé, il te faut une micro-entreprise, qui se crée en ligne.",
  },
  {
    q: "Combien je gagne ?",
    r: "Une commission par client signé, selon l'offre qu'il choisit, puis une chaque mois où il reste abonné : pendant 12 mois même si ton contrat s'arrête, puis aussi longtemps que tu travailles avec nous. Les montants exacts te sont donnés avant de commencer.",
  },
  {
    q: "Et après ma candidature ?",
    r: "On les lit toutes. Si c'est oui, on te contacte et on crée ton compte. Si c'est non, un email t'explique pourquoi et quand tu peux repostuler.",
  },
];

const GRAND_TITRE = "text-[clamp(36px,4.4vw,60px)]! font-bold! leading-[1.02]! tracking-[-0.025em]!";

// L'accueil, ouvert à tous : le rôle d'appelant, un appel pour essayer, et comment postuler.
// Pas de chiffres ici : les montants sont donnés aux appelants au moment de commencer.
export default function Accueil() {
  return (
    <>
      <main className="mx-auto flex w-full max-w-[1312px] flex-1 flex-col gap-[clamp(72px,9vw,128px)] px-[clamp(16px,4vw,32px)] pt-8 pb-24">
        <Hero bouton={<BoutonAction />} />

        <section className="flex flex-col gap-12">
          <h2 className={GRAND_TITRE}>Tu appelles, on conclut</h2>
          <ol className="grid grid-cols-[repeat(auto-fit,minmax(min(300px,100%),1fr))] gap-x-12 gap-y-10">
            {ETAPES.map((e, k) => (
              <li key={e.titre} className="flex flex-col gap-3.5">
                <span aria-hidden className="flex items-center">
                  <span className={`size-6 rounded-full ${k === 2 ? "bg-ambre" : "bg-vert"}`} />
                  {k < 2 && <span className="ml-2.5 h-1 flex-1 rounded bg-vert" />}
                </span>
                <h3 className="font-titre text-[28px] leading-[1.15] font-semibold tracking-[-0.015em]">{e.titre}</h3>
                <p className="max-w-[380px] text-[17px] leading-[1.55] text-doux">{e.texte}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="flex flex-wrap gap-5">
          <div className="carte flex flex-[1_1_min(480px,100%)] flex-col gap-[18px] p-[clamp(28px,4vw,48px)]!">
            <h2 className="text-[clamp(32px,3.4vw,46px)]! font-bold! leading-[1.02]! tracking-[-0.025em]!">Ce que tu présentes</h2>
            <p className="text-lg leading-[1.55] text-doux">
              Quand quelqu&apos;un cherche un plombier, il demande à Google, et de plus en plus à ChatGPT. Legend Web aide les
              entreprises à y apparaître, et à voir si ça progresse.
            </p>
            <a href="https://legendweb.fr/" target="_blank" rel="noopener noreferrer" className="bouton-lien mt-auto self-start">
              Voir legendweb.fr
              <Icone nom="droite" taille={20} />
            </a>
          </div>
          <div className="grid flex-[1_1_min(560px,100%)] grid-cols-[repeat(auto-fit,minmax(min(240px,100%),1fr))] gap-x-5">
            {AVANTAGES.map((a) => (
              <div key={a.titre} className="flex flex-col gap-2 border-t-[1.5px] border-bord px-1 py-7">
                <h3 className="font-titre text-2xl leading-[1.15] font-semibold tracking-[-0.015em]">{a.titre}</h3>
                <p className="text-[17px] leading-normal text-doux">{a.texte}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="flex flex-wrap gap-x-20 gap-y-8">
          <h2 className={`${GRAND_TITRE} flex-[1_1_320px]`}>Tes questions</h2>
          <Questions questions={QUESTIONS} />
        </section>

        <Suspense>
          <Final />
        </Suspense>
      </main>
      <PiedDePage />
    </>
  );
}

// Seulement pour les visiteurs : un membre connecté est déjà lancé.
async function Final() {
  await connection();
  if (await estMembreConnecte()) return null;
  return (
    <section className="flex flex-wrap items-center justify-between gap-6 rounded-[32px] bg-carte p-[clamp(28px,4vw,56px)]">
      <h2 className={GRAND_TITRE}>Envie d&apos;essayer pour de vrai ?</h2>
      <BoutonAction />
    </section>
  );
}
