// Pour un constat du dossier : où le voir de ses yeux, et pourquoi il compte. Sans IA : de simples règles
// sur la façon dont les constats sont écrits. Pas de règle sûre, pas d'aide.
export type OuVoir = {
  invisible: boolean; // rien à voir en regardant la page
  ou: string;
  pourquoi: string;
  lien?: { url: string; libelle: string };
  code?: string; // adresse à coller dans le navigateur pour lire le code de la page
};

const CODE = "Sur ordinateur : copie l'adresse du code, colle-la dans un nouvel onglet, puis fais Ctrl + F et cherche";

export function ouVoir(probleme: string, url: string | undefined): OuVoir | null {
  // Les textes cités entre guillemets viennent du site : ils ne disent pas de quel constat il s'agit.
  const t = probleme.replace(/«[^»]*»/g, "«»").toLowerCase();
  const adresse = url && URL.canParse(url) && /^https?:/.test(url) ? new URL(url) : null;
  const code = adresse ? `view-source:${adresse.href}` : undefined;
  const surLeSite = (chemin: string, libelle: string) => (adresse ? { url: adresse.origin + chemin, libelle } : undefined);

  if (/images? sur \d+/.test(t)) {
    return {
      invisible: true,
      ou: `Les photos s'affichent normalement : c'est leur description cachée qui manque. ${CODE} « <img » : le texte prévu se trouve après « alt= ».`,
      pourquoi: "Google comprend mal une photo toute seule. Il lit surtout le texte qui la décrit.",
      code,
    };
  }
  if (/noindex/.test(t)) {
    return {
      invisible: true,
      ou: `Ça ne se voit pas sur la page. ${CODE} « noindex ».`,
      pourquoi: "Ce réglage demande à Google de ne pas montrer la page dans ses résultats.",
      code,
    };
  }
  if (/un réglage du site interdit/.test(t)) {
    return {
      invisible: true,
      ou: "Ça ne se voit pas sur le site. Le réglage est écrit dans un petit fichier que tout le monde peut ouvrir : cherche les lignes « Disallow ».",
      pourquoi: "Ce fichier dit aux robots ce qu'ils ont le droit de lire.",
      lien: surLeSite("/robots.txt", "Ouvrir ce fichier"),
    };
  }
  if (/pas trouvé de plan du site/.test(t)) {
    return {
      invisible: true,
      ou: "Ça ne se voit pas sur le site. Le plan est un fichier fait pour Google, souvent à l'adresse ci-dessous : une page d'erreur veut dire qu'il n'y est pas.",
      pourquoi: "Ce plan donne à Google la liste des pages, pour qu'il n'en oublie pas.",
      lien: surLeSite("/sitemap.xml", "Essayer l'adresse habituelle"),
    };
  }
  if (/d'après le plan du site/.test(t)) {
    return {
      invisible: true,
      ou: "La date n'est pas affichée sur le site. Elle est dans le plan fait pour Google, souvent à l'adresse ci-dessous, à côté de « lastmod ».",
      pourquoi: "Un site qui ne bouge plus donne l'impression d'une entreprise moins active.",
      lien: surLeSite("/sitemap.xml", "Essayer l'adresse habituelle"),
    };
  }
  if (/dans le code du site ne présente/.test(t)) {
    return {
      invisible: true,
      ou: `Ça ne se voit pas sur la page. ${CODE} « ld+json » : c'est là que se trouve d'habitude cette fiche d'identité.`,
      pourquoi: "Cette fiche dit clairement à Google et aux IA le métier, l'adresse et les horaires, sans les laisser deviner.",
      code,
    };
  }
  if (/grands? titres?/.test(t)) {
    // « 3 grands titres » ou « pas de grand titre » : l'œil voit de gros textes, le code dit lesquels sont des titres.
    if (/pas de grand titre|a \d+ grands titres/.test(t)) {
      return {
        invisible: true,
        ou: `À l'œil, un gros texte peut ressembler à un titre sans en être un pour Google. ${CODE} « <h1 » : il devrait y en avoir un seul.`,
        pourquoi: "Google se sert du titre principal pour savoir de quoi parle la page.",
        code,
      };
    }
    return {
      invisible: false,
      ou: "Le plus souvent, c'est le gros texte en haut de la page. S'il n'y est pas, il est seulement dans le code : cherche « <h1 ».",
      pourquoi: "Google se sert du titre principal pour savoir de quoi parle la page.",
      code,
    };
  }
  if (/description/.test(t)) {
    return {
      invisible: true,
      ou: `Ne le cherche pas sur la page : ce texte est rangé dans le code, pour Google. Google peut l'afficher sous leur nom dans ses résultats, ou en choisir un autre. ${CODE} « description ».${
        /titre/.test(t) ? " Le titre, lui, se lit en passant la souris sur l'onglet." : ""
      }`,
      pourquoi: "C'est souvent la première phrase qu'un client lit sur eux, avant même d'ouvrir le site.",
      lien: adresse ? { url: `https://www.google.com/search?q=${encodeURIComponent(`site:${adresse.hostname}`)}`, libelle: "Voir leurs pages dans Google" } : undefined,
      code,
    };
  }
  // « Un titre de l'accueil a une faute » : peut-être un titre dans la page, on ne sait pas lequel.
  if (/titre/.test(t) && !/\bun titre\b(?! d'un)/.test(t)) {
    return {
      invisible: true,
      ou: "Ne le cherche pas dans la page : ouvre-la et passe la souris sur son onglet, tout en haut du navigateur. C'est aussi, en général, la ligne bleue sur laquelle on clique dans Google.",
      pourquoi: "Google s'en sert pour savoir de quoi parle la page, et le client pour choisir où cliquer.",
    };
  }
  if (/sans cadenas/.test(t)) {
    return {
      invisible: false,
      ou: "Ouvre le site et regarde à gauche de l'adresse, tout en haut : le navigateur peut écrire « Non sécurisé ».",
      pourquoi: "Ce message peut faire hésiter un client avant de remplir un formulaire.",
    };
  }
  if (/adapté au téléphone/.test(t)) {
    return {
      invisible: false,
      ou: "Ouvre le site sur ton téléphone : il faut zoomer pour lire.",
      pourquoi: "Beaucoup de clients cherchent depuis leur téléphone.",
    };
  }
  if (/le bas du site affiche/.test(t)) {
    return {
      invisible: false,
      ou: "Descends tout en bas de la page : l'année est dans la dernière ligne.",
      pourquoi: "Une vieille année donne l'impression que le site est abandonné.",
    };
  }
  return null;
}
