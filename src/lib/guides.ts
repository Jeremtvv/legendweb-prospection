import { GUIDE_APPEL, GUIDE_APPEL_STAGIAIRE } from "@/lib/guide-appel";
import type { Profil } from "@/lib/profil";

// Les guides des appelants. Pour ajouter ou modifier un article : changer ce fichier
// (le guide complet des appels est dans guide-appel.ts).
// Chaque bloc est un paragraphe (texte), une liste (puces) ou un encadré (à retenir),
// des questions-réponses ou un exemple de dialogue.

export type Bloc =
  | { texte: string }
  | { liste: string[] }
  | { encadre: string }
  | { questions: { q: string; r: string }[] }
  | { dialogue: { qui: string; dit: string }[] };

export type Guide = {
  slug: string;
  titre: string;
  resume: string;
  minutes: number;
  independant?: boolean; // ne concerne que les appelants payés à la commission, pas les stagiaires
  sections: { titre: string; blocs: Bloc[] }[];
  sources?: { titre: string; url: string }[];
};

export const GUIDES: Guide[] = [
  GUIDE_APPEL,
  {
    slug: "seo-geo",
    titre: "Le SEO et le GEO expliqués simplement",
    resume: "Ce que propose Legend Web, avec des mots simples, pour savoir de quoi tu parles au téléphone.",
    minutes: 6,
    sections: [
      {
        titre: "Le SEO : être trouvé sur Google",
        blocs: [
          {
            texte:
              "Quand quelqu'un tape « plombier Bordeaux » sur Google, il clique presque toujours sur les premiers résultats. Le SEO (référencement naturel), c'est tout ce qui aide un site à remonter dans ces résultats, sans payer de publicité.",
          },
          {
            liste: [
              "Un site rapide, qui marche bien sur téléphone.",
              "Des pages qui disent clairement ce que fait l'entreprise et où elle travaille.",
              "Une fiche Google (Google Business Profile) complète, avec des avis clients.",
              "Pas d'erreurs techniques qui empêchent Google de lire le site.",
            ],
          },
          {
            encadre:
              "Pour un artisan, le plus important est souvent la recherche locale : apparaître sur Google Maps quand un client cherche son métier dans sa ville.",
          },
        ],
      },
      {
        titre: "Le GEO : être cité par les IA",
        blocs: [
          {
            texte:
              "De plus en plus de gens posent leurs questions à ChatGPT, Gemini ou aux réponses IA de Google, au lieu de cliquer sur des liens. Le GEO (Generative Engine Optimization), c'est faire en sorte que ces IA connaissent l'entreprise et la recommandent.",
          },
          {
            texte:
              "Les IA lisent les sites comme Google, mais elles aiment les pages qui répondent clairement à des questions, les informations à jour, et les entreprises dont on parle ailleurs (avis, annuaires).",
          },
        ],
      },
      {
        titre: "Ce que fait Legend Web",
        blocs: [
          {
            texte:
              "Legend Web est un abonnement qui aide les entreprises à se faire trouver sur internet : sur Google et Google Maps (le SEO) et dans les réponses des IA comme ChatGPT ou Gemini (le GEO). Le client voit où il apparaît et comment sa visibilité progresse.",
          },
          {
            liste: [
              "Essentiel : 1 site suivi chaque semaine, fiche Google suivie avec alerte à chaque nouvel avis, rapport mensuel.",
              "Pro : tout Essentiel pour 3 sites, plus la position sur Google Maps et la visibilité dans les IA.",
              "Agence : pour 10 sites, à la marque de l'agence. Plutôt pour les agences web.",
            ],
          },
          {
            encadre:
              "La phrase à retenir : « On optimise votre site de l'intérieur pour que Google et les IA comme ChatGPT le comprennent mieux et vous trouvent plus facilement. » Legend Web ne refait pas le site à neuf, et rien ne change sans l'accord du client. L'audit gratuit, le client le lance lui-même sur legendweb.fr. Si on te demande les prix, dis « à partir de 79 € par mois, sans engagement ». Tu ne conseilles pas de forfait et tu ne fais pas de remise : un responsable s'en occupe.",
          },
        ],
      },
      {
        titre: "Ce qu'il ne faut jamais promettre",
        blocs: [
          {
            liste: [
              "« Vous serez premier sur Google » : personne ne peut le garantir.",
              "Un nombre précis de clients ou de chiffre d'affaires en plus.",
              "« Nous travaillons avec Google » ou « de la part de Google » : c'est faux et interdit.",
              "Une fonction qui n'est pas dans l'offre. Si tu ne sais pas, dis que tu vérifies.",
            ],
          },
        ],
      },
    ],
  },
  {
    slug: "devenir-auto-entrepreneur",
    independant: true,
    titre: "Devenir auto-entrepreneur",
    resume: "Pourquoi ce statut, et comment le créer gratuitement en ligne en une vingtaine de minutes.",
    minutes: 4,
    sections: [
      {
        titre: "Pourquoi ce statut",
        blocs: [
          {
            texte:
              "Tu travailles pour Legend Web comme apporteur d'affaires indépendant : tu choisis tes horaires et tu es payé à la commission sur les clients que tu rapportes. Pour facturer ces commissions, il te faut un statut d'entreprise : la micro-entreprise (auto-entrepreneur) est la plus simple.",
          },
        ],
      },
      {
        titre: "Les étapes",
        blocs: [
          {
            liste: [
              "Va sur le guichet unique officiel : formalites.entreprises.gouv.fr. La création est gratuite : méfie-toi des sites qui la font payer.",
              "Choisis « micro-entrepreneur » et décris ton activité : apport d'affaires, mise en relation commerciale.",
              "Tu reçois ton numéro SIRET en quelques jours, puis un mail de l'URSSAF pour créer ton espace.",
              "Ouvre un compte bancaire dédié à ton activité (un compte courant séparé suffit).",
            ],
          },
          {
            encadre:
              "Si tu touches le chômage ou que tu as moins de 26 ans, renseigne-toi sur l'ACRE : elle réduit tes cotisations la première année.",
          },
        ],
      },
      {
        titre: "Facturer Legend Web",
        blocs: [
          {
            texte:
              "Quand tu demandes un versement dans « Ma cagnotte », ta facture à Legend Web est préparée toute seule : tu n'as qu'à l'enregistrer en PDF et la garder. Elle porte ton nom, ton SIRET, la date, le détail des commissions, et la mention « TVA non applicable, article 293 B du CGI ».",
          },
        ],
      },
    ],
    sources: [
      { titre: "Guichet unique des formalités d'entreprise", url: "https://formalites.entreprises.gouv.fr" },
    ],
  },
  {
    slug: "declarer-a-l-urssaf",
    independant: true,
    titre: "Déclarer ses revenus à l'URSSAF",
    resume: "Combien tu paies, quand déclarer, et comment ne rien oublier.",
    minutes: 3,
    sections: [
      {
        titre: "Le principe",
        blocs: [
          {
            texte:
              "Tu déclares ce que tu as encaissé (le chiffre d'affaires), chaque mois ou chaque trimestre, sur autoentrepreneur.urssaf.fr. L'URSSAF calcule tes cotisations en pourcentage : si tu n'as rien encaissé, tu déclares 0 € et tu ne paies rien.",
          },
          {
            encadre:
              "Compte environ 21 à 26 % de ce que tu encaisses, selon l'activité inscrite à ta création. Le simulateur de l'URSSAF te donne le chiffre exact : mets-le de côté à chaque paiement.",
          },
        ],
      },
      {
        titre: "À ne pas oublier",
        blocs: [
          {
            liste: [
              "Déclarer même quand tu as gagné 0 €, sinon tu reçois une pénalité.",
              "Déclarer ce qui est arrivé sur ton compte, à la date où c'est arrivé.",
              "Garder toutes tes factures.",
              "Chaque année, reporter ton chiffre d'affaires sur ta déclaration d'impôts.",
            ],
          },
        ],
      },
    ],
    sources: [
      { titre: "Le site de l'URSSAF pour les auto-entrepreneurs", url: "https://www.autoentrepreneur.urssaf.fr" },
      { titre: "Service-public : cotisations d'un micro-entrepreneur", url: "https://entreprendre.service-public.gouv.fr/vosdroits/F36232" },
    ],
  },
];

// Un stagiaire lit les mêmes guides, sans ceux de l'auto-entrepreneur ni les passages sur les commissions.
export const guidesPour = (role: Profil["role"] | undefined): Guide[] =>
  role === "stagiaire" ? GUIDES.filter((g) => !g.independant).map((g) => (g === GUIDE_APPEL ? GUIDE_APPEL_STAGIAIRE : g)) : GUIDES;

export const trouverGuide = (slug: string, role: Profil["role"] | undefined) => guidesPour(role).find((g) => g.slug === slug);
