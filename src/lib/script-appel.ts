import type { EtapeScript, ObjectionScript, Phrase } from "@/components/script-appel";
import type { AnalyseSite } from "@/lib/fiche";
import { OBJECTIONS } from "@/lib/guide-appel";
import type { Pitch } from "@/lib/pitch";

// Le client lance lui-même son audit ici ; l'appelant lui donne le lien.
export const LIEN_AUDIT = "https://legendweb.fr/audit-seo-gratuit";

// Ce que l'analyse du site a mesuré, en une phrase à dire. Rien n'est inventé : pas de mesure, pas de phrase.
export function constatsDuSite(site: AnalyseSite | undefined): Phrase[] {
  if (!site || site.erreur) return [];
  const vu: Phrase[] = [];
  const aide = "Vu sur son site par l'outil.";
  if (site.robots_ia_bloques?.length) vu.push({ texte: "Votre site empêche ChatGPT de le lire, donc il peut difficilement parler de vous.", aide });
  if (site.mobile === false) vu.push({ texte: "Votre site n'est pas adapté au téléphone : il faut zoomer pour le lire.", aide });
  if (site.https === false) vu.push({ texte: "Quand on ouvre votre site, le navigateur le signale comme « non sécurisé ». Ça peut faire hésiter les gens.", aide });
  if (site.vitesse?.score_mobile != null && site.vitesse.score_mobile < 50)
    vu.push({ texte: "Votre site est lent à s'ouvrir sur un téléphone.", aide: `Note de vitesse mesurée par Google : ${site.vitesse.score_mobile} sur 100.` });
  return vu;
}

// Les quatre temps de l'appel. Le pitch sur mesure passe d'abord ; sans lui, des phrases simples et vraies.
export function scriptAppel({
  pitch,
  prenom,
  personne,
  site,
  domaine,
  rappel,
}: {
  pitch?: Pitch;
  prenom: string;
  personne: string | null;
  site?: AnalyseSite;
  domaine: string | null;
  rappel: boolean;
}): EtapeScript[] {
  const constats = pitch?.constats.length ? pitch.constats.map((c) => ({ texte: c.texte, aide: `Source : ${c.source}` })) : constatsDuSite(site);
  return [
    {
      nom: "Te présenter",
      phrases: [
        {
          texte:
            pitch?.accroche ??
            `Bonjour, ${prenom}, de Legend Web. Je suis bien avec ${personne ?? "le ou la responsable"} ? ${
              rappel ? "Vous m'aviez dit de vous rappeler." : "Je vous appelle en une minute, au sujet de votre visibilité sur Google."
            }`,
          aide: "Souris, ça s'entend.",
        },
      ],
    },
    {
      nom: "Ce que tu as vu",
      phrases: constats.length
        ? constats
        : [
            {
              texte: domaine
                ? "Je regarde comment les clients trouvent les entreprises comme la vôtre sur Google et dans ChatGPT."
                : "Je n'ai pas trouvé de site pour votre entreprise. Beaucoup de clients regardent d'abord Google Maps et les avis.",
              aide: domaine ? "Ouvre son site avant d'appeler : un exemple vrai vaut mieux que cette phrase." : "Vérifie sur Google avant d'appeler.",
            },
          ],
    },
    {
      nom: "Ta question",
      phrases: [{ texte: pitch?.question ?? "Aujourd'hui, vos nouveaux clients vous trouvent comment ?", aide: "Puis écoute, sans couper." }],
    },
    {
      nom: "L'audit gratuit",
      phrases: [
        {
          texte:
            pitch?.objectif ??
            (domaine
              ? "On propose un audit gratuit de votre visibilité sur Google et dans ChatGPT. Vous recevez le rapport sous 24 h. Je vous donne le lien ?"
              : "Est-ce qu'un responsable peut vous rappeler pour faire le point sur votre présence en ligne ?"),
          ...(domaine ? { lien: LIEN_AUDIT } : { aide: "Un « oui » ? Choisis « Intéressé »." }),
        },
      ],
    },
  ];
}

const sansGuillemets = (t: string) => t.replace(/^«\s*/, "").replace(/\s*»$/, "").replace(/\.$/, "");

// Les objections du pitch, puis celles du guide. Le conseil entre parenthèses, à la fin, est pour l'appelant.
export function objectionsAppel(pitch?: Pitch): ObjectionScript[] {
  const duGuide = [4, 1, 6, 5, 0, 3, 2, 7, 8, 9, 10, 11, 12, 13].map((i) => OBJECTIONS[i]).filter(Boolean);
  // Le prix : toujours la réponse du guide. Les pitchs déjà écrits renvoient encore vers le site.
  const duPitch = (pitch?.objections ?? []).filter((o) => !/co[uû]t|prix|tarif/i.test(o.objection));
  const toutes = [...duPitch.map((o) => ({ q: o.objection, r: o.reponse })), ...duGuide];
  const vues = new Set<string>();
  return toutes
    .map(({ q, r }) => {
      const conseil = /\s*\(([^()]*(?:\([^()]*\)[^()]*)*)\)\s*$/.exec(r);
      return { q: sansGuillemets(q), r: conseil ? r.slice(0, conseil.index) : r, aide: conseil?.[1] };
    })
    .filter((o) => {
      const cle = o.q.toLowerCase().replace(/[^\p{L}]/gu, "");
      return vues.has(cle) ? false : !!vues.add(cle);
    });
}

// Le même constat, en quelques mots, pour une liste.
export function constatCourt(site: AnalyseSite | undefined, domaine: string | null): string | null {
  if (!domaine) return "Pas de site trouvé";
  if (!site || site.erreur) return null;
  if (site.vitesse?.score_mobile != null && site.vitesse.score_mobile < 50) return "Site lent sur téléphone";
  if (site.mobile === false) return "Site pas adapté au téléphone";
  if (site.https === false) return "Site pas sécurisé";
  if (site.robots_ia_bloques?.length) return "Site fermé à ChatGPT";
  return null;
}
