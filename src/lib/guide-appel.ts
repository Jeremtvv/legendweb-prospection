import type { Guide } from "@/lib/guides";

// Les réponses aux objections : dans le guide, et à portée de clic sur la fiche et en mode appel.
export const OBJECTIONS: { q: string; r: string }[] = [
  {
    q: "« Je ne suis pas intéressé. »",
    r: "Je comprends, je vous appelle sans prévenir. Juste une question avant de vous laisser : c'est le sujet qui ne vous parle pas, ou ce n'est pas le moment ? (S'il répète non, remercie et raccroche.)",
  },
  {
    q: "« J'ai déjà quelqu'un pour mon site. »",
    r: "Très bien, vous pouvez le garder, on travaille en complément. On optimise votre site de l'intérieur pour que Google et les IA comme ChatGPT le comprennent mieux et vous trouvent plus facilement. Rien ne change sans votre accord. L'audit gratuit vous montre où vous en êtes, et vous pourrez le montrer à votre prestataire.",
  },
  {
    q: "« Concrètement, vous faites quoi sur mon site ? »",
    r: "On l'optimise de l'intérieur, pour que Google et les IA comme ChatGPT le comprennent mieux et vous trouvent plus facilement. Ce qu'il faut faire dépend de votre site : l'audit gratuit le montre, et un responsable vous explique ensuite le détail. (Ne promets jamais une place précise.)",
  },
  {
    q: "« Je n'ai pas de site. »",
    r: "Ce n'est pas bloquant pour en parler. Beaucoup de clients regardent d'abord Google Maps et les avis. Aujourd'hui, vous avez une fiche Google ? (Legend Web ne crée pas de site : ne le propose pas. En cas de doute, demande à un responsable.)",
  },
  {
    q: "« Je n'ai pas le temps. »",
    r: "Je comprends. Quel serait le meilleur moment pour vous rappeler deux minutes ? (Puis note « À rappeler ».)",
  },
  {
    q: "« Envoyez-moi un mail. »",
    r: "Avec plaisir. Je vous envoie le lien de l'audit gratuit : vous entrez l'adresse de votre site et votre email, et vous recevez le rapport sous 24 h. À quelle adresse ?",
  },
  {
    q: "« Ça coûte combien ? »",
    // Prix public de legendweb.fr/tarifs (Essentiel, TTC) : s'il change là-bas, le changer ici aussi.
    r: "L'audit est gratuit. Et si vous voulez aller plus loin, c'est à partir de 79 € par mois, sans engagement. Mais voyez d'abord ce qu'il trouve sur votre site : on le lance ensemble, pendant que je vous ai au téléphone ? (Il dit oui ? Envoie-lui le lien et reste en ligne pendant qu'il le lance. Ne conseille pas de forfait et ne propose jamais de remise : un responsable s'en occupe.)",
  },
  {
    q: "« C'est trop cher. »",
    r: "Je comprends, et ce n'est pas à décider aujourd'hui. Regardez d'abord l'audit gratuit : vous verrez si le sujet en vaut la peine pour vous.",
  },
  {
    q: "« J'ai assez de clients. »",
    r: "Tant mieux. Certains s'en servent pour choisir leurs chantiers et être moins dépendants du bouche-à-oreille. C'est un sujet pour vous, ou pas du tout ?",
  },
  {
    q: "« On m'a déjà promis la première place sur Google. »",
    r: "Et vous avez raison de vous méfier : personne ne peut la garantir, et je ne vous la promets pas. L'audit vous montre simplement où vous apparaissez aujourd'hui.",
  },
  {
    q: "« Je dois en parler à mon associé. »",
    r: "Bien sûr. Je vous envoie le lien de l'audit gratuit : vous le lancez, vous regardez le rapport ensemble, et je vous rappelle quand ?",
  },
  {
    q: "« Vous êtes un robot ? »",
    r: "Non, je m'appelle … et je vous appelle pour Legend Web. Je comprends la question, il y en a beaucoup en ce moment.",
  },
  {
    q: "« Comment vous avez eu mon numéro ? »",
    r: "Il est public. Je l'ai trouvé sur (la source écrite à côté du numéro : votre site, par exemple), et le nom de votre entreprise vient du registre officiel. Si vous préférez ne plus être appelé, je le note tout de suite et c'est définitif. (S'il insiste : il peut aussi écrire à contact@legendweb.fr pour voir ou faire effacer ses informations.)",
  },
  {
    q: "« C'est une arnaque ? »",
    r: "Je comprends la méfiance. L'audit est gratuit, sans carte bancaire et sans accès à votre site. Qu'est-ce qui vous fait douter ?",
  },
];

// Le guide complet des appelants : ce qui les attend, l'appel du début à la fin, les refus, le suivi.
const guideAppel = (stagiaire: boolean): Guide => ({
  slug: "reussir-un-appel",
  titre: stagiaire ? "Le guide complet pour appeler" : "Le guide complet de l'appelant",
  resume:
    "À lire avant ton premier appel : ce qui t'attend, comment mener un appel du début à la fin, quoi répondre aux objections et comment bien vivre les refus.",
  minutes: 15,
  sections: [
    {
      titre: "Ce qui t'attend vraiment",
      blocs: [
        {
          texte:
            "Autant le dire tout de suite : tu vas entendre beaucoup de « non ». La plupart de tes appels finiront sur un répondeur, un « pas intéressé » ou un « je n'ai pas le temps ». C'est normal, et c'est pareil pour tous ceux qui prospectent, même les très bons.",
        },
        {
          liste: [
            "Beaucoup d'appels sans réponse : un artisan est sur un chantier, un commerçant est avec un client.",
            "Des refus rapides, parfois secs. Ils arrivent souvent avant même que tu aies expliqué quoi que ce soit.",
            "Quelques vraies conversations, où la personne t'écoute et pose des questions.",
            "De temps en temps, un « oui » pour l'audit gratuit. C'est pour celui-là que tu appelles.",
          ],
        },
        {
          texte: stagiaire
            ? "Appeler est une partie de ton stage, pas tout ton stage : tu as aussi tes missions. Les premiers résultats peuvent mettre du temps à arriver, et personne ne te jugera sur un nombre de « oui ». Le but est d'apprendre."
            : "Tu es indépendant : tu travailles quand tu veux, dans les créneaux autorisés, et tu es payé à la commission quand un client signe. L'avantage, c'est la liberté. Le revers, c'est que les premiers résultats peuvent mettre du temps à arriver. Ne compte pas sur un revenu dès la première semaine.",
        },
        {
          encadre:
            "Ton métier n'est pas de convaincre tout le monde. C'est de trouver, parmi beaucoup d'entreprises, celles que le sujet intéresse.",
        },
      ],
    },
    {
      titre: "Les règles à respecter (obligatoires)",
      blocs: [
        {
          liste: [
            "Appelle du lundi au vendredi, de 10 h à 13 h et de 14 h à 20 h (heure de Paris). Jamais le week-end ni les jours fériés. En dehors, le bouton d'appel de l'outil est bloqué.",
            "N'appelle que des entreprises, sur leur numéro professionnel, pour parler de leur activité. Si tu tombes sur le numéro privé d'un particulier, excuse-toi, raccroche et préviens un responsable.",
            "Dès le début, dis ton prénom, que tu appelles pour Legend Web, et pourquoi tu appelles.",
            "Appelle avec un numéro visible, jamais en numéro masqué.",
            "Si on te demande d'où vient le numéro, réponds la vérité : regarde la fiche, et si tu ne sais pas, dis que tu te renseignes.",
            "Si la personne ne veut plus être appelée, arrête tout de suite, confirme-lui que c'est noté et clique « Ne plus contacter ».",
            "N'enregistre jamais un appel, et n'écris dans tes notes que ce qui sert au suivi : rien sur la santé, la famille ou les opinions de la personne.",
          ],
        },
        {
          encadre:
            "Depuis le 11 août 2026, on n'a plus le droit d'appeler un particulier pour lui vendre quelque chose sans son accord, et la liste Bloctel a disparu. Une entreprise peut encore être appelée sans accord préalable si le sujet concerne son activité, mais elle doit savoir qui l'appelle et pouvoir dire stop simplement.",
        },
      ],
    },
    {
      titre: "Te préparer",
      blocs: [
        {
          texte: "Avant de commencer, deux minutes suffisent pour te mettre en bonne condition :",
        },
        {
          liste: [
            "Un endroit calme, un casque ou des écouteurs, un verre d'eau, le téléphone chargé.",
            "L'outil ouvert, et de quoi noter.",
            "Des sessions courtes : une heure concentrée, une pause, puis on reprend. C'est mieux que quatre heures à bout de souffle.",
            "Commence par un appel facile, comme un rappel promis, pour te chauffer la voix.",
          ],
        },
        {
          texte:
            "Puis, pour chaque entreprise, prends une minute sur sa fiche. Lis le pitch préparé, choisis un seul constat à donner et repère le nom du dirigeant. Un bon constat vaut mieux que cinq : tu appelles avec un vrai sujet, pas avec un discours tout fait.",
        },
        {
          texte: "Pense aussi à son métier pour choisir l'heure :",
        },
        {
          liste: [
            "Restaurants : évite le service du midi et du soir, essaie plutôt vers 15 h ou 16 h.",
            "Artisans du bâtiment : souvent plus disponibles en fin de journée, après le chantier.",
            "Commerces et salons : plutôt en début de matinée ou en début d'après-midi, quand il y a moins de monde.",
            "Bureaux et cabinets : le matin, ou juste après la pause de midi.",
          ],
        },
        {
          encadre: "Ce sont des pistes, pas des règles. Regarde tes propres résultats et garde les heures où ça décroche.",
        },
      ],
    },
    {
      titre: "Ta voix fait la moitié du travail",
      blocs: [
        {
          texte:
            "Au téléphone, la personne ne te voit pas. En quelques secondes, elle décide si elle t'écoute, surtout grâce à ta façon de parler.",
        },
        {
          liste: [
            "Souris en parlant. Ça s'entend vraiment.",
            "Parle plus lentement que d'habitude : avec le stress, on accélère toujours.",
            "Fais des phrases courtes, puis tais-toi. Un silence laisse à l'autre la place de répondre.",
            "Tiens-toi droit, ou appelle debout : ta voix sera plus posée.",
            "Parle normalement, comme à un voisin que tu respectes. Si tu lis un texte, ça s'entend.",
            "Vouvoie, et utilise le nom de la personne une ou deux fois, pas plus.",
          ],
        },
        {
          encadre:
            "Entraîne-toi à voix haute avant ton premier appel, seul ou avec un ami qui joue le client pressé. Dix répétitions changent tout.",
        },
      ],
    },
    {
      titre: "Le déroulé d'un appel",
      blocs: [
        {
          encadre: "L'objectif d'un premier appel est d'obtenir un « oui » pour l'audit gratuit, pas de vendre ni de faire signer.",
        },
        {
          liste: [
            "L'ouverture : qui tu es, pour qui tu appelles, et pourquoi.",
            "Le constat : une chose concrète et vraie sur son entreprise, tirée de la fiche.",
            "La question : tu le fais parler de la façon dont ses clients le trouvent.",
            "L'écoute : tu le laisses finir et tu notes ses mots.",
            "La proposition : l'audit gratuit de son site. Tu lui donnes le lien, il le lance lui-même sur legendweb.fr.",
            "La fin : tu répètes ce qui est convenu, tu remercies et tu notes le résultat.",
          ],
        },
        { texte: "Voici à quoi ça peut ressembler. Adapte avec tes mots, ne l'apprends pas par cœur." },
        {
          dialogue: [
            { qui: "Toi", dit: "Bonjour, Camille, de Legend Web. Je suis bien avec M. Martin ?" },
            { qui: "Client", dit: "Oui, c'est pour quoi ?" },
            {
              qui: "Toi",
              dit: "C'est un appel commercial, je vous le dis tout de suite. J'ai regardé comment on trouve votre entreprise sur internet et j'ai vu quelque chose qui peut vous servir. Vous avez une minute ?",
            },
            { qui: "Client", dit: "Une minute, alors." },
            {
              qui: "Toi",
              dit: "Merci. Votre site bloque les robots de ChatGPT : quand quelqu'un lui demande un plombier à Bordeaux, il peut difficilement parler de vous. Aujourd'hui, vos nouveaux clients vous trouvent comment ?",
            },
            { qui: "Client", dit: "Surtout par le bouche-à-oreille. Un peu Google." },
            {
              qui: "Toi",
              dit: "D'accord. Et Google, vous aimeriez qu'il vous en amène plus, ou ça vous va comme ça ?",
            },
            { qui: "Client", dit: "Plus, ce serait bien, oui." },
            {
              qui: "Toi",
              dit: "Alors je vous propose un audit gratuit : il faut juste l'adresse de votre site et votre email, et vous recevez sous 24 h ce qui vous freine sur Google et dans les IA. Ça ne vous engage à rien. On le lance ensemble maintenant ?",
            },
          ],
        },
        {
          encadre:
            "Le lien de l'audit est sur la fiche de l'entreprise, avec un bouton pour le copier. Le constat de cet exemple est inventé. Au téléphone, ne donne que des constats écrits sur la fiche de l'entreprise.",
        },
      ],
    },
    {
      titre: "Si ce n'est pas le dirigeant qui répond",
      blocs: [
        {
          texte:
            "Souvent, tu tombes sur un salarié, un conjoint ou un accueil. Cette personne n'est pas un obstacle : elle peut t'aider. Sois aussi poli avec elle qu'avec le patron, et ne mens jamais sur la raison de ton appel.",
        },
        {
          dialogue: [
            { qui: "Toi", dit: "Bonjour, Camille, de Legend Web. J'appelle au sujet de votre visibilité sur Google. Qui s'en occupe chez vous ?" },
            { qui: "Accueil", dit: "C'est Mme Durand, mais elle n'est pas là." },
            { qui: "Toi", dit: "Merci. Quel est le meilleur moment pour la joindre ?" },
          ],
        },
        {
          texte:
            "Note le nom de la personne à joindre et le bon moment, puis clique « À rappeler ». La prochaine fois, tu demanderas directement Mme Durand.",
        },
      ],
    },
    {
      titre: "Si tu tombes sur le répondeur",
      blocs: [
        {
          texte:
            "Laisse un message court, une seule fois par entreprise. Le pitch de la fiche t'en propose un. Ton prénom, Legend Web, la raison de l'appel, et c'est tout : pas de fausse urgence, pas de « c'est important, rappelez-moi vite ».",
        },
        {
          texte:
            "Clique ensuite « Pas de réponse ». L'entreprise revient toute seule deux jours ouvrés plus tard, et sort de ta liste d'appels après trois essais (elle revient une dernière fois deux mois plus tard). Essaie à une autre heure à chaque fois.",
        },
      ],
    },
    {
      titre: "Les questions qui font parler",
      blocs: [
        {
          texte:
            "Dans un bon appel, c'est surtout le client qui parle. Pose une question ouverte, écoute la réponse en entier, puis rebondis sur ce qu'il vient de dire.",
        },
        {
          liste: [
            "« Aujourd'hui, vos nouveaux clients vous trouvent comment ? »",
            "« Quand vous tapez votre métier et votre ville sur Google, vous vous voyez ? »",
            "« Est-ce que des clients vous disent qu'ils vous ont trouvé sur Google ? »",
            "« Quel type de clients vous aimeriez avoir en plus ? »",
            "« Vous avez déjà demandé à ChatGPT de conseiller une entreprise comme la vôtre ? »",
          ],
        },
        {
          encadre: "Reprends ses mots. S'il dit « je veux moins courir après les chantiers », ne réponds pas « visibilité » : réponds « moins courir après les chantiers ».",
        },
      ],
    },
    {
      titre: "Répondre aux objections",
      blocs: [
        {
          texte:
            "Une objection n'est pas toujours un refus : c'est souvent une question ou un réflexe. Écoute jusqu'au bout, montre que tu as compris, réponds en une phrase, puis pose une question.",
        },
        {
          questions: OBJECTIONS,
        },
        {
          encadre:
            "Une seule relance, pas plus. Si la personne redit non, tu t'arrêtes. Insister te fait perdre du temps et abîme l'image de Legend Web.",
        },
      ],
    },
    {
      titre: "Quand c'est non",
      blocs: [
        {
          texte:
            "Finis toujours proprement. La personne se souviendra de ta politesse, et un « non » d'aujourd'hui peut changer plus tard.",
        },
        {
          dialogue: [
            { qui: "Client", dit: "Non, vraiment, ça ne m'intéresse pas." },
            { qui: "Toi", dit: "Pas de souci, merci de m'avoir répondu. Bonne journée !" },
          ],
        },
        { texte: "Puis choisis le bon bouton :" },
        {
          liste: [
            "« Refus » : il n'est pas intéressé.",
            "« À rappeler » : il est d'accord pour qu'on le rappelle, et tu sais quand. Un « non » poli n'est pas un « rappelez-moi ».",
            "« Hors cible » : l'entreprise est fermée, ou l'offre n'a pas de sens pour elle.",
            "« Ne plus contacter » : il ne veut plus être appelé. L'entreprise ne sera plus jamais proposée.",
          ],
        },
        {
          texte:
            "Si on te parle mal, ne réponds pas sur le même ton et ne te justifie pas. Tu as le droit de couper court : « Je vous laisse, bonne journée. » Si on te menace, raccroche et écris à un responsable dans Messages.",
        },
      ],
    },
    {
      titre: "Ne pas se laisser abattre par les refus",
      blocs: [
        {
          texte:
            "C'est la partie la plus dure, et personne n'y échappe. Après plusieurs refus de suite, on peut se sentir nul ou énervé. Garde ça en tête : la personne ne te connaît pas. Elle dit non à un appel qui tombe au mauvais moment, pas à toi.",
        },
        {
          liste: [
            "Ne te juge pas sur un appel. Regarde plutôt ta semaine : appels passés, vraies conversations, audits acceptés.",
            "Fixe-toi un but que tu maîtrises, comme un nombre d'appels, plutôt qu'un nombre de « oui ».",
            "Après un appel désagréable, lève-toi, respire, bois un verre d'eau. Ne rappelle pas tout de suite, énervé : le suivant l'entendrait.",
            "Après un bon appel, enchaîne : c'est là que ta voix est la meilleure.",
            "Après une série de refus, demande-toi une seule chose : à quel moment est-ce que je les perds ? Change ce point-là, et seulement lui.",
            stagiaire
              ? "Arrête-toi quand tu n'en peux plus : fais une pause ou passe à une mission, ce n'est pas un échec."
              : "Arrête-toi quand tu n'en peux plus. Tu es indépendant : une pause ou une journée sans appel, ce n'est pas un échec.",
          ],
        },
        {
          texte: "Pour savoir quoi changer :",
        },
        {
          questions: [
            { q: "On raccroche dès les premières secondes", r: "Travaille ton ouverture : plus lente, plus courte, avec la raison de l'appel tout de suite." },
            { q: "On t'écoute, puis « pas intéressé »", r: "Ton constat n'est pas assez concret. Choisis-en un qui touche ses clients, pas la technique." },
            { q: "La conversation est bonne, mais pas d'audit", r: "Tu oublies peut-être de le proposer clairement. Pose la question, puis tais-toi." },
            { q: "Ça ne répond jamais", r: "Change d'heure ou de métier avant de changer de discours." },
          ],
        },
        {
          encadre:
            "Un refus rapide est une bonne nouvelle : il te laisse du temps pour celui qui dira oui. Et si tu bloques, écris dans Messages, on regarde ensemble.",
        },
      ],
    },
    {
      titre: "Le suivi : là où beaucoup se joue",
      blocs: [
        {
          texte:
            "Peu de gens disent oui du premier coup. Celui qui rappelle au moment promis, avec le bon prénom et le bon sujet, se démarque tout de suite.",
        },
        {
          liste: [
            "Fixe un moment précis avec la personne : « mardi vers 15 h », pas « un de ces jours ».",
            "Note-le tout de suite : clique « À rappeler », choisis la date, puis « Enregistrer ».",
            "Écris deux lignes : le prénom, ce qui l'intéresse, ce que tu as promis.",
            "Rappelle à l'heure dite, et commence par ça : « Vous m'aviez dit de vous rappeler aujourd'hui. »",
            "Après l'envoi du lien de l'audit, rappelle deux ou trois jours plus tard : « Vous avez pu le lancer ? Qu'est-ce qui vous a le plus surpris ? »",
            "Si la personne repousse plusieurs fois, demande-lui simplement si tu dois arrêter de la rappeler. Tu seras fixé.",
          ],
        },
        {
          encadre: "Ouvre « À rappeler » au début de chaque session : ce sont tes meilleures chances de la journée.",
        },
      ],
    },
    {
      titre: "Utiliser l'outil, étape par étape",
      blocs: [
        {
          liste: [
            "Recherches : lance une recherche par métier et par ville, dans ta zone.",
            "À prendre : des entreprises déjà repérées par les responsables, que tu peux t'attribuer.",
            "Appels du jour : ta liste, avec les rappels promis en premier. Le mode appel te les présente un par un, avec le pitch.",
            "Résultat de l'appel : écris ta note d'abord, puis choisis ce qui s'est passé. Une erreur de clic ? « Je me suis trompé, annuler », pendant 10 minutes.",
            "Réservation : une entreprise que tu trouves ou que tu appelles est à toi pendant 15 jours, et chaque appel noté relance ces 15 jours. Sans rien faire, elle redevient libre.",
            "Mes prospects chauds : sur ton accueil, tous ceux qui sont intéressés, avec la prochaine date.",
            "À rappeler : tes prospects chauds, tes rappels promis et les entreprises qui n'ont pas répondu.",
            "Transmettre aux responsables : proposé juste après « Intéressé », et sur la fiche. Explique pourquoi il est chaud, ce qui s'est dit et ce qui est convenu.",
            `Mes transmis : pour suivre où en sont tes prospects.${stagiaire ? "" : " Ma cagnotte : pour suivre tes commissions."}`,
          ],
        },
        {
          texte: `Tu ne vends pas, tu ne négocies pas et tu ne fais pas signer. Si on te demande les prix, dis « à partir de 79 € par mois, sans engagement », puis reviens à l'audit gratuit. Ton travail : donner envie, envoyer le lien de l'audit, puis transmettre le prospect. Il voit dans son rapport ce qui freine son site, un responsable le recontacte et conclut. S'il signe, tu es prévenu dans tes messages${stagiaire ? "" : " et ta commission arrive dans ta cagnotte, 14 jours après la signature"}. S'il s'inscrit tout seul après son audit, un responsable peut le rattacher à toi : note donc bien chaque appel.`,
        },
        {
          encadre:
            "Une bonne note de transmission évite au client de tout répéter : « Mme Durand, gérante. Veut plus de clients sur Google Maps. Attend un appel jeudi après 14 h. »",
        },
      ],
    },
    {
      titre: "Ce qu'il ne faut jamais faire",
      blocs: [
        {
          liste: [
            "Promettre la première place sur Google, ou un nombre de clients.",
            "Dire ou laisser croire que tu appelles de la part de Google.",
            "Conseiller un forfait, proposer une remise ou conclure la vente : c'est le travail des responsables.",
            "Inventer un problème, un chiffre ou un concurrent pour faire peur.",
            "Dire que Legend Web refait les sites à neuf : on les optimise de l'intérieur, pour qu'ils soient mieux trouvés.",
            "Rappeler quelqu'un qui a demandé à ne plus être appelé.",
            "Improviser une réponse : « Je vérifie et je reviens vers vous » est toujours une bonne réponse.",
          ],
        },
      ],
    },
    {
      titre: "À garder sous les yeux",
      blocs: [
        {
          liste: [
            "Avant : la fiche lue, un constat choisi, le sourire.",
            "Au début : mon prénom, Legend Web, pourquoi j'appelle.",
            "Pendant : une question, puis j'écoute.",
            "Le but : un « oui » pour l'audit gratuit.",
            "Si c'est non : une relance au plus, merci, bonne journée.",
            "Après : la note, le résultat, le rappel. Puis l'appel suivant.",
          ],
        },
      ],
    },
  ],
  sources: [
    {
      titre: "CNIL : les règles de la prospection par téléphone",
      url: "https://cnil.fr/fr/prospection-commerciale-par-telephone-hors-automate-dappel-quelles-sont-les-regles",
    },
    {
      titre: "Ministère de l'Économie : les règles du démarchage téléphonique pour les entreprises",
      url: "https://www.economie.gouv.fr/dgccrf/les-fiches-pratiques/les-regles-du-demarchage-telephonique-simposant-aux-entreprises",
    },
  ],
});

export const GUIDE_APPEL = guideAppel(false);
export const GUIDE_APPEL_STAGIAIRE = guideAppel(true);
