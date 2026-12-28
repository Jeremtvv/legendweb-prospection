import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Suspense } from "react";
import { connection } from "next/server";
import { BoutonsAction, PiedDePage } from "@/components/entete-public";
import { ROBOTS_PAGE_PUBLIQUE } from "@/lib/indexation";
import { estMembreConnecte } from "@/lib/session";

export const metadata: Metadata = {
  title: "Legend Web — Devenir appelant",
  description: "L'espace des appelants de Legend Web : appelle des entreprises, propose un audit gratuit, touche une commission.",
  robots: ROBOTS_PAGE_PUBLIQUE,
};

// L'accueil, ouvert à tous : ce qu'est Legend Web, le rôle d'appelant, et comment postuler.
// Pas de chiffres ici : les montants sont donnés aux appelants au moment de commencer.
export default function Accueil() {
  return (
    <>
      <main className="flex-1">
        <Hero />
        <LegendWeb />
        <Etapes />
        <Avantages />
        <Conseils />
        <Questions />
        <Suspense>
          <Final />
        </Suspense>
      </main>
      <PiedDePage />
    </>
  );
}

function Hero() {
  return (
    <section className="relative overflow-hidden">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(60%_60%_at_50%_0%,rgba(195,233,159,0.16),transparent)]"
      />
      <div className="relative mx-auto flex w-full max-w-4xl flex-col items-center px-4 pt-20 pb-16 text-center md:pt-28 md:pb-24">
        <p className="rounded-full border border-neutral-300 px-4 py-1.5 text-sm text-neutral-600">
          L&apos;espace des appelants de Legend Web
        </p>
        <h1 className="mt-6 text-4xl font-semibold tracking-tight text-balance md:text-6xl">
          Fais connaître Legend Web aux entreprises, <span className="text-[#c3e99f]">gagne une commission</span> à chaque client
        </h1>
        <p className="mt-6 max-w-2xl text-lg text-pretty text-neutral-600">
          Tu appelles des entreprises (artisans, commerces, cabinets…), tu leur proposes un audit gratuit de leur
          visibilité sur Google et dans les IA, et tu touches une commission sur chaque client signé, puis chaque mois où il reste abonné.
        </p>
        <div className="mt-9">
          <BoutonsAction centre />
        </div>
        <p className="mt-6 text-sm text-neutral-500">100 % à distance · Tes horaires · Pas besoin d&apos;être expert</p>
      </div>
    </section>
  );
}

function Titre({ sur, children }: { sur: string; children: ReactNode }) {
  return (
    <>
      <p className="text-sm font-medium tracking-wide text-[#c3e99f] uppercase">{sur}</p>
      <h2 className="mt-2 text-3xl font-semibold tracking-tight text-balance md:text-4xl">{children}</h2>
    </>
  );
}

function LegendWeb() {
  const points = [
    {
      titre: "Être trouvée sur Google (SEO)",
      texte: "Remonter dans les résultats et sur Google Maps quand un client cherche son métier dans sa ville.",
    },
    {
      titre: "Être recommandée par les IA (GEO)",
      texte: "Être citée quand quelqu'un demande conseil à ChatGPT, Gemini ou aux réponses IA de Google.",
    },
    {
      titre: "Suivre sa visibilité",
      texte: "Le client voit où il apparaît, sur Google comme dans les IA, et comment ça progresse.",
    },
  ];
  return (
    <section className="border-t border-neutral-200">
      <div className="mx-auto grid w-full max-w-6xl gap-10 px-4 py-20 md:grid-cols-2 md:px-8">
        <div>
          <Titre sur="Ce que tu vas présenter">Legend Web, c&apos;est quoi ?</Titre>
          <p className="mt-5 text-lg text-neutral-600">
            Une plateforme qui aide les entreprises à se faire trouver sur internet : sur Google (le SEO) et dans
            les réponses des intelligences artificielles comme ChatGPT (le GEO).
          </p>
          <p className="mt-4 text-neutral-600">
            Aujourd&apos;hui, beaucoup de gens cherchent un plombier, un restaurant ou un avocat sur Google, ou le
            demandent directement à ChatGPT. Une entreprise mal référencée perd ces clients sans même le savoir. Legend
            Web optimise son site de l&apos;intérieur, pour que Google et les IA le comprennent mieux et la trouvent plus
            facilement.
          </p>
          <a
            href="https://legendweb.fr/"
            target="_blank"
            rel="noopener noreferrer"
            className="mt-6 inline-block font-medium text-[#c3e99f] underline-offset-4 hover:underline"
          >
            Découvrir le site legendweb.fr ↗
          </a>
        </div>
        <ul className="flex flex-col gap-4">
          {points.map((p, i) => (
            <li key={p.titre} className="flex gap-4 rounded-2xl border border-neutral-200 bg-neutral-50/50 p-5">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#c3e99f]/15 font-semibold text-[#c3e99f]">
                {i + 1}
              </span>
              <div>
                <p className="font-medium">{p.titre}</p>
                <p className="mt-1 text-sm text-neutral-600">{p.texte}</p>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

function Etapes() {
  const etapes = [
    {
      titre: "Tu choisis qui appeler",
      texte: "L'outil te trouve des entreprises par métier et par ville, avec leur nom et leur adresse. Tu cherches leur numéro et leur site, tu les ajoutes, et l'outil regarde ce qui empêche ce site d'être bien trouvé.",
    },
    {
      titre: "Tu appelles",
      texte: "Tu présentes Legend Web et donnes le lien de l'audit gratuit, que l'entreprise lance elle-même sur legendweb.fr. Pour chaque entreprise, un pitch sur mesure t'aide à trouver les bons mots.",
    },
    {
      titre: "On conclut, tu es payé",
      texte: "Quand une entreprise est intéressée, tu la transmets à l'équipe, qui la recontacte après son audit et s'occupe de la signature. Le client reste le tien : la commission est pour toi.",
    },
  ];
  return (
    <section className="border-t border-neutral-200">
      <div className="mx-auto w-full max-w-6xl px-4 py-20 md:px-8">
        <Titre sur="Ton rôle">Appelant, en trois étapes</Titre>
        <ol className="mt-10 grid gap-5 md:grid-cols-3">
          {etapes.map((e, i) => (
            <li key={e.titre} className="rounded-2xl border border-neutral-200 bg-neutral-50/50 p-6">
              <span className="text-sm font-medium text-neutral-500">Étape {i + 1}</span>
              <p className="mt-2 text-xl font-semibold">{e.titre}</p>
              <p className="mt-3 text-neutral-600">{e.texte}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

function Icone({ children }: { children: ReactNode }) {
  return (
    <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#c3e99f]/12 text-[#c3e99f]">
      <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        {children}
      </svg>
    </span>
  );
}

function Avantages() {
  const avantages: { titre: string; texte: string; icone: ReactNode }[] = [
    {
      titre: "100 % à distance",
      texte: "De chez toi ou d'ailleurs, avec un téléphone et un ordinateur.",
      icone: (
        <>
          <path d="M3 10.5 12 3l9 7.5" />
          <path d="M5 9.5V21h14V9.5" />
        </>
      ),
    },
    {
      titre: "Tes horaires",
      texte: "Tu t'organises comme tu veux, en respectant les horaires d'appel autorisés.",
      icone: (
        <>
          <circle cx="12" cy="12" r="9" />
          <path d="M12 7v5l3 2" />
        </>
      ),
    },
    {
      titre: "Payé à la commission",
      texte: "Une commission pour chaque client signé, puis une autre chaque mois où il reste abonné.",
      icone: (
        <>
          <path d="M17 6.5a7 7 0 1 0 0 11" />
          <path d="M4 10h9M4 14h9" />
        </>
      ),
    },
    {
      titre: "Des bonus par paliers",
      texte: "Plus tu signes de clients, plus tu débloques de bonus.",
      icone: <path d="M4 20h4v-6H4zM10 20h4V9h-4zM16 20h4V4h-4z" />,
    },
  ];
  return (
    <section className="border-t border-neutral-200">
      <div className="mx-auto w-full max-w-6xl px-4 py-20 md:px-8">
        <Titre sur="Pourquoi nous rejoindre">Un job qui s&apos;adapte à toi</Titre>
        <ul className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {avantages.map((a) => (
            <li key={a.titre} className="rounded-2xl border border-neutral-200 bg-neutral-50/50 p-6">
              <Icone>{a.icone}</Icone>
              <p className="mt-4 text-lg font-semibold">{a.titre}</p>
              <p className="mt-2 text-neutral-600">{a.texte}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

function Conseils() {
  const conseils = [
    {
      titre: "Prépare ton appel",
      texte: "Avant de composer le numéro, lis la fiche de l'entreprise : son site, sa fiche Google, ce qui l'empêche d'être bien trouvée. Tu appelles avec un vrai sujet.",
    },
    {
      titre: "Parle de leur entreprise, pas de toi",
      texte: "Présente-toi en une phrase, puis donne un constat concret : « Votre site empêche ChatGPT de le lire, donc il ne peut pas vous recommander. »",
    },
    {
      titre: "Vise l'audit gratuit, pas la vente",
      texte: "Le but d'un premier appel, c'est un « oui » pour l'audit gratuit. La signature, l'équipe s'en occupe ensuite.",
    },
    {
      titre: "Note tout et rappelle",
      texte: "Un « pas maintenant » n'est pas un non. Note le résultat tout de suite et programme un rappel au bon moment.",
    },
    {
      titre: "Respecte les règles",
      texte: "On n'appelle que des entreprises, en semaine aux heures autorisées. Si quelqu'un ne veut plus être appelé, on arrête.",
    },
    {
      titre: "Reste poli, toujours",
      texte: "Même si on te raccroche au nez. Une entreprise qui dit non aujourd'hui peut dire oui dans six mois.",
    },
  ];
  return (
    <section className="border-t border-neutral-200">
      <div className="mx-auto w-full max-w-6xl px-4 py-20 md:px-8">
        <Titre sur="Bien prospecter">Nos conseils pour réussir tes appels</Titre>
        <p className="mt-4 max-w-2xl text-neutral-600">
          Les mêmes que dans les guides de l&apos;outil, où tu trouveras aussi les réponses aux objections les plus
          courantes.
        </p>
        <ul className="mt-10 grid gap-x-10 gap-y-8 md:grid-cols-2 lg:grid-cols-3">
          {conseils.map((c) => (
            <li key={c.titre} className="border-l-2 border-[#c3e99f]/60 pl-5">
              <p className="text-lg font-semibold">{c.titre}</p>
              <p className="mt-2 text-neutral-600">{c.texte}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

function Questions() {
  const questions = [
    {
      q: "Faut-il de l'expérience ?",
      r: "Non. Il faut surtout être à l'aise au téléphone et avoir envie d'apprendre. Les guides et le pitch préparé pour chaque entreprise t'aident à démarrer.",
    },
    {
      q: "Quel est le statut ?",
      r: "Tu travailles en indépendant, comme apporteur d'affaires. Pour être payé, il te faut un statut d'auto-entrepreneur (micro-entreprise), qui se crée en ligne.",
    },
    {
      q: "Combien je gagne ?",
      r: "Une commission sur chaque client signé, qui dépend de l'offre qu'il choisit, puis une commission chaque mois tant qu'il reste abonné : pendant 12 mois même si ton contrat s'arrête, puis aussi longtemps que tu travailles avec nous. Des bonus s'ajoutent par paliers. Tout s'additionne dans ta cagnotte, dans l'outil, et les montants exacts te sont donnés avant de commencer.",
    },
    {
      q: "Et après ma candidature ?",
      r: "On lit chaque candidature. Si elle est retenue, on te contacte et on crée ton compte pour accéder à l'outil. Sinon, tu reçois un email qui t'explique pourquoi, et à partir de quand tu peux repostuler.",
    },
  ];
  return (
    <section className="border-t border-neutral-200">
      <div className="mx-auto w-full max-w-3xl px-4 py-20 md:px-8">
        <Titre sur="Questions fréquentes">Ce qu&apos;il faut savoir</Titre>
        <div className="mt-8 divide-y divide-neutral-200 rounded-2xl border border-neutral-200">
          {questions.map((x) => (
            <details key={x.q} className="group p-5">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-lg font-medium">
                {x.q}
                <span className="text-2xl leading-none text-neutral-500 transition group-open:rotate-45">+</span>
              </summary>
              <p className="mt-3 text-neutral-600">{x.r}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

// Seulement pour les visiteurs : un membre connecté est déjà lancé.
async function Final() {
  await connection();
  if (await estMembreConnecte()) return null;
  return (
    <section className="border-t border-neutral-200">
      <div className="mx-auto flex w-full max-w-3xl flex-col items-center px-4 py-20 text-center">
        <h2 className="text-3xl font-semibold tracking-tight md:text-4xl">Envie de te lancer ?</h2>
        <p className="mt-4 text-lg text-neutral-600">Postuler prend deux minutes.</p>
        <div className="mt-8">
          <BoutonsAction centre />
        </div>
      </div>
    </section>
  );
}
