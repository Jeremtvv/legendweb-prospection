import type { AnalyseSite } from "@/lib/fiche";

type Compte = { n: number; exemples: string[] };

// Ce que le programme a compté sur une quarantaine de pages (worker/prospection_worker/audit.py).
export type AuditPages = {
  pages_lues: number;
  limite?: boolean;
  introuvables?: Compte;
  accueil_noindex?: boolean;
  peu_lisible?: boolean;
  pages_jugees?: number;
  sans_titre?: Compte;
  meme_titre?: Compte & { titre?: string };
  sans_h1?: Compte;
  sans_description?: Compte;
  pages_vides?: Compte;
  images?: number;
  images_sans_texte?: number;
  temps_median_ms?: number;
};

// À quel assistant appartient chaque robot bloqué, pour le dire simplement.
const ASSISTANTS: [RegExp, string][] = [
  [/^(GPTBot|OAI-SearchBot|ChatGPT-User)$/, "ChatGPT"],
  [/^Claude/, "Claude"],
  [/^Perplexity/, "Perplexity"],
  [/^Google-Extended$/, "Gemini"],
];

export type PointAudit = { titre: string; aDire: string };

const exemple = (c: Compte) => {
  const e = c.exemples.find((x) => x !== "/");
  if (!e) return "";
  return c.n > 1 ? `, par exemple « ${e} »` : ` (« ${e} »)`;
};

// Ce qui ne va pas, en phrases à dire au téléphone, du plus parlant au moins parlant. On montre le problème,
// jamais la solution ni une promesse, et seulement ce qui a été vu : l'appelant peut lire tel quel.
export function pointsAudit(site: AnalyseSite | null | undefined): PointAudit[] {
  if (!site || site.erreur) return [];
  const a = site.audit;
  const points: PointAudit[] = [];
  const ajouter = (titre: string, aDire: string) => points.push({ titre, aDire });

  if (a?.accueil_noindex) {
    ajouter("Accueil caché à Google", "Votre page d'accueil contient un réglage qui demande à Google de ne pas l'afficher dans ses résultats.");
  }
  if (site.https === false) {
    ajouter("Site non sécurisé", "Votre site n'est pas en https : le navigateur peut afficher « Non sécurisé » à vos visiteurs.");
  }
  if (site.mobile === false) {
    ajouter("Pas adapté au téléphone", "Votre site n'est pas réglé pour les téléphones : il peut s'afficher en tout petit, et vos clients doivent zoomer.");
  }
  if (a?.introuvables?.n) {
    const { n } = a.introuvables;
    ajouter(
      n > 1 ? `${n} pages introuvables` : "Une page introuvable",
      `Sur votre site, ${n > 1 ? `des liens mènent à ${n} pages qui n'existent plus` : "un lien mène à une page qui n'existe plus"}${exemple(a.introuvables)}. Le visiteur tombe sur une erreur.`,
    );
  }
  const bloques = site.robots_ia_bloques ?? [];
  if (bloques.length) {
    const noms = [...new Set(bloques.flatMap((b) => ASSISTANTS.filter(([m]) => m.test(b)).map(([, n]) => n)))];
    ajouter(
      "Fermé à des robots d'IA",
      `Votre site interdit l'accès à des robots d'IA${noms.length ? ` (${noms.join(", ")})` : ""} : ces assistants ont plus de mal à lire vos pages et à parler de vous.`,
    );
  }
  const score = site.vitesse?.score_mobile;
  if (score != null && score < 90) {
    const lcp = site.vitesse?.lcp?.replace(/\s/g, " ").replace(/(\d)\.(\d)/, "$1,$2").replace(/ s$/, " secondes");
    ajouter(
      score < 50 ? "Lent sur téléphone" : "Vitesse à améliorer sur téléphone",
      `Google donne ${score} sur 100 à la vitesse de votre site sur téléphone${lcp ? `, et le contenu principal met ${lcp} à s'afficher` : ""}.`,
    );
  } else if (score == null && (a?.temps_median_ms ?? 0) > 1500) {
    ajouter("Site lent à répondre", `Vos pages mettent environ ${(a!.temps_median_ms! / 1000).toFixed(1).replace(".", ",")} secondes à répondre, avant même de s'afficher.`);
  }
  if (a?.pages_vides?.n) {
    const { n } = a.pages_vides;
    ajouter(
      n > 1 ? `${n} pages presque vides` : "Une page presque vide",
      `${n > 1 ? `${n} de vos pages n'ont` : "Une de vos pages n'a"} presque pas de texte${exemple(a.pages_vides)} : Google a du mal à comprendre ce que vous y proposez.`,
    );
  }
  if (a?.meme_titre?.n) {
    ajouter(
      `${a.meme_titre.n} pages avec le même titre`,
      `${a.meme_titre.n} de vos pages portent le même titre${a.meme_titre.titre ? `, « ${a.meme_titre.titre} »` : ""} : Google a du mal à savoir laquelle montrer.`,
    );
  }
  if (!site.titre && !a?.peu_lisible) {
    ajouter("Pas de titre pour Google", "Votre page d'accueil n'a pas de titre, alors que c'est ce que Google montre en premier dans ses résultats.");
  } else if (a?.sans_titre?.n) {
    ajouter("Des pages sans titre", `${a.sans_titre.n} de vos pages n'${a.sans_titre.n > 1 ? "ont" : "a"} pas de titre pour Google${exemple(a.sans_titre)}.`);
  }
  if (a?.sans_h1?.n) {
    const { n } = a.sans_h1;
    ajouter(
      "Grand titre manquant",
      `${n > 1 ? `${n} de vos pages n'ont` : "Une de vos pages n'a"} pas de titre principal${exemple(a.sans_h1)} : c'est ce qui annonce le sujet de la page à Google.`,
    );
  }
  if (a?.sans_description?.n) {
    const { n } = a.sans_description;
    ajouter(
      "Pas de présentation pour Google",
      `${n > 1 ? `${n} de vos pages n'ont` : "Une de vos pages n'a"} pas le petit texte prévu pour les résultats de Google : il choisit lui-même quoi afficher sous votre nom.`,
    );
  } else if (!a && !site.description) {
    ajouter("Pas de présentation pour Google", "Votre page d'accueil n'a pas le petit texte prévu pour les résultats de Google : il choisit lui-même quoi afficher sous votre nom.");
  }
  if (site.donnees_structurees?.length === 0 && !a?.peu_lisible) {
    ajouter(
      "Entreprise mal décrite pour Google et les IA",
      "Votre page d'accueil n'a pas la fiche, invisible pour les visiteurs, qui dit clairement à Google et aux IA qui vous êtes et ce que vous faites.",
    );
  }
  const sansTexte = a?.images_sans_texte ?? 0;
  if (sansTexte >= 5) {
    ajouter("Photos muettes pour Google", `${sansTexte} images de votre site n'ont pas de texte qui les décrit : Google sait mal ce qu'elles montrent.`);
  }
  return points;
}

// Où en est la préparation d'un appel, pour la liste du jour.
export type EtatAudit = "pret" | "rien_vu" | "illisible" | "a_faire" | "sans_site";
export function etatAudit(l: { domaine: string | null; site: AnalyseSite | null }): { etat: EtatAudit; texte: string } {
  if (!l.domaine) return { etat: "sans_site", texte: "Site à trouver" };
  if (!l.site) return { etat: "a_faire", texte: "Audit à faire" };
  if (l.site.erreur) return { etat: "illisible", texte: "Site illisible" };
  const n = pointsAudit(l.site).length;
  // Lu par une ancienne version du programme : trop peu de pages pour dire que tout va bien.
  if (!n && !l.site.audit) return { etat: "a_faire", texte: "Audit à refaire" };
  return n ? { etat: "pret", texte: `Audit prêt · ${n} point${n > 1 ? "s" : ""}` } : { etat: "rien_vu", texte: "Rien vu de gênant" };
}
