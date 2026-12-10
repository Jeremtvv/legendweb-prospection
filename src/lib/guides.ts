// Les guides des appelants. Pour ajouter ou modifier un article : changer ce fichier.
// Chaque bloc est un paragraphe (texte), une liste (puces) ou un encadré (à retenir).

export type Bloc =
  | { texte: string }
  | { liste: string[] }
  | { encadre: string }
  | { questions: { q: string; r: string }[] };

export type Guide = {
  slug: string;
  titre: string;
  resume: string;
  minutes: number;
  sections: { titre: string; blocs: Bloc[] }[];
  sources?: { titre: string; url: string }[];
};

export const GUIDES: Guide[] = [
  {
    slug: "seo-geo",
    titre: "Le SEO et le GEO expliqués simplement",
    resume: "Ce que Legend Web vend, avec des mots simples, pour savoir de quoi tu parles au téléphone.",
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
              "Essentiel, 79 € HT par mois : 1 site suivi chaque semaine, fiche Google suivie avec alerte à chaque nouvel avis, rapport mensuel.",
              "Pro, 199 € HT par mois : tout Essentiel pour 3 sites, plus la position sur Google Maps et la visibilité dans les IA.",
              "Agence, 490 € HT par mois : pour 10 sites, à la marque de l'agence. Plutôt pour les agences web.",
            ],
          },
          {
            encadre:
              "Legend Web ne refait pas et ne répare pas les sites : il travaille la visibilité de l'entreprise. Les offres sont sans engagement. Les prix peuvent changer : en cas de doute, renvoie vers le site de Legend Web plutôt que d'inventer.",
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
    slug: "reussir-un-appel",
    titre: "Réussir un appel de prospection",
    resume: "Les règles à respecter, le déroulé d'un appel et les réponses aux objections les plus courantes.",
    minutes: 8,
    sections: [
      {
        titre: "Les règles à respecter (obligatoires)",
        blocs: [
          {
            liste: [
              "Appelle du lundi au vendredi, de 10 h à 13 h et de 14 h à 20 h. Jamais le week-end ni les jours fériés.",
              "N'appelle que des entreprises, sur leur numéro professionnel, pour parler de leur activité.",
              "Dès le début, dis ton prénom, que tu appelles pour Legend Web, et pourquoi tu appelles.",
              "Si la personne dit qu'elle ne veut plus être appelée, arrête tout de suite et clique « Ne plus contacter » sur la fiche.",
              "Reste poli en toutes circonstances, même si on te raccroche au nez.",
            ],
          },
          {
            encadre:
              "Depuis le 11 août 2026, on n'a plus le droit d'appeler un particulier pour lui vendre quelque chose sans son accord. On ne démarche donc que des entreprises, pour leur activité professionnelle.",
          },
        ],
      },
      {
        titre: "Avant d'appeler",
        blocs: [
          {
            texte:
              "Ouvre la fiche du prospect et clique « Préparer le pitch ». Lis les constats : fiche Google, avis, ce qui empêche Google ou les IA de bien lire le site. Tu appelles avec un vrai sujet, pas avec un discours tout fait.",
          },
        ],
      },
      {
        titre: "Le déroulé d'un appel",
        blocs: [
          {
            liste: [
              "Présente-toi en une phrase et demande à parler au dirigeant.",
              "Donne un constat concret sur son site ou sa fiche Google (tiré du pitch).",
              "Pose une question : « Aujourd'hui, vos nouveaux clients vous trouvent comment ? »",
              "Propose l'audit gratuit de sa visibilité sur Google et dans les IA : c'est l'objectif de l'appel, pas la vente.",
              "Note le résultat tout de suite dans l'outil, avec un rappel si on te le demande.",
            ],
          },
          {
            encadre: "L'objectif d'un premier appel est d'obtenir un « oui » pour l'audit gratuit, pas de faire signer.",
          },
        ],
      },
      {
        titre: "Les objections courantes",
        blocs: [
          {
            questions: [
              {
                q: "« J'ai déjà quelqu'un pour mon site. »",
                r: "Très bien, on ne touche pas au site. Nous, on aide votre entreprise à être trouvée sur Google et recommandée par les IA. L'audit gratuit vous montre où vous en êtes, et vous pourrez le montrer à votre prestataire.",
              },
              {
                q: "« Je n'ai pas le temps. »",
                r: "Je comprends. Quel serait le meilleur moment pour vous rappeler deux minutes ? (Puis note « À rappeler ».)",
              },
              {
                q: "« Envoyez-moi un mail. »",
                r: "Avec plaisir. Pour vous envoyer quelque chose d'utile : c'est plutôt Google, Google Maps ou les IA comme ChatGPT qui vous intéressent ?",
              },
              {
                q: "« Ça coûte combien ? »",
                r: "L'audit est gratuit. Ensuite l'abonnement commence à 79 € HT par mois, sans engagement.",
              },
              {
                q: "« J'ai assez de clients. »",
                r: "Tant mieux. Beaucoup d'artisans s'en servent pour choisir leurs chantiers et être moins dépendants du bouche-à-oreille.",
              },
              {
                q: "« C'est une arnaque ? »",
                r: "Je comprends la méfiance. Il n'y a rien à payer pour l'audit, et l'abonnement est sans engagement. Vous pouvez aller voir le site de Legend Web.",
              },
            ],
          },
        ],
      },
    ],
  },
  {
    slug: "devenir-auto-entrepreneur",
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
              "Chaque mois, tu fais une facture à Legend Web du montant indiqué dans « Mes gains ». La facture porte ton nom, ton SIRET, la date, le détail des commissions, et la mention « TVA non applicable, article 293 B du CGI ».",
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

export function trouverGuide(slug: string) {
  return GUIDES.find((g) => g.slug === slug);
}
