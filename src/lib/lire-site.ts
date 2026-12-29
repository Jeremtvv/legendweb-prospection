import { lookup as resoudre } from "node:dns";
import http from "node:http";
import https from "node:https";
import { BlockList, isIP, type LookupFunction } from "node:net";
import { brotliDecompressSync, gunzipSync, inflateSync } from "node:zlib";

// Lecture du site d'une entreprise au moment d'une question. L'adresse vient de la fiche, donc d'une saisie :
// on ne sort que vers internet, jamais vers une machine interne, même après une redirection.
const DELAI = 8000;
const TAILLE_MAX = 2_000_000;
const TEXTE_MAX = 5000;

const interdites = new BlockList();
for (const [ip, taille] of [
  ["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8], ["169.254.0.0", 16], ["172.16.0.0", 12],
  ["192.0.0.0", 24], ["192.168.0.0", 16], ["198.18.0.0", 15], ["224.0.0.0", 3],
] as const) interdites.addSubnet(ip, taille, "ipv4");

export function adressePublique(ip: string): boolean {
  if (isIP(ip) === 4) return !interdites.check(ip, "ipv4");
  // En IPv6, seules les adresses 2000::/3 sont publiques ; 2002: et 2001:0: peuvent cacher une adresse IPv4.
  return isIP(ip) === 6 && /^[23][0-9a-f]{3}:/i.test(ip) && !/^(2002:|2001:0{0,4}:)/i.test(ip);
}

// Vérifié au moment même de la connexion : le nom ne peut pas changer d'adresse entre-temps.
const versInternet: LookupFunction = (hote, options, fini) =>
  resoudre(hote, { ...options, all: true }, (e, adresses) => {
    if (e) return fini(e, "", 0);
    const bonnes = adresses.filter((a) => adressePublique(a.address));
    if (!bonnes.length || bonnes.length !== adresses.length) return fini(new Error("adresse refusée"), "", 0);
    if (options.all) return fini(null, bonnes);
    fini(null, bonnes[0].address, bonnes[0].family);
  });

export type Reponse = { statut: number; url: string; texte: string; html: boolean };

function decoder(corps: Buffer, type: string) {
  const jeu = /charset=["']?([\w-]+)/i.exec(type)?.[1] ?? /<meta[^>]+charset=["']?([\w-]+)/i.exec(corps.subarray(0, 3000).toString("latin1"))?.[1];
  try {
    return new TextDecoder(jeu ?? "utf-8").decode(corps);
  } catch {
    return new TextDecoder().decode(corps);
  }
}

function demander(url: URL): Promise<{ statut: number; vers?: string; corps: Buffer; type: string }> {
  return new Promise((ok, ko) => {
    const r = (url.protocol === "https:" ? https : http).get(
      url,
      {
        lookup: versInternet,
        signal: AbortSignal.timeout(DELAI),
        headers: { "User-Agent": "Mozilla/5.0 (compatible; lecture-de-site)", Accept: "text/html,*/*;q=0.8", "Accept-Language": "fr", "Accept-Encoding": "identity" },
      },
      (rep) => {
        const morceaux: Buffer[] = [];
        let taille = 0;
        rep.on("data", (m: Buffer) => {
          taille += m.length;
          if (taille > TAILLE_MAX) r.destroy(new Error("page trop lourde"));
          else morceaux.push(m);
        });
        rep.on("error", ko);
        rep.on("end", () => {
          try {
            const brut = Buffer.concat(morceaux);
            const o = { maxOutputLength: TAILLE_MAX };
            const enc = rep.headers["content-encoding"];
            const corps = enc === "gzip" ? gunzipSync(brut, o) : enc === "br" ? brotliDecompressSync(brut, o) : enc === "deflate" ? inflateSync(brut, o) : brut;
            ok({ statut: rep.statusCode ?? 0, vers: rep.headers.location, corps, type: rep.headers["content-type"] ?? "" });
          } catch (e) {
            ko(e);
          }
        });
      },
    );
    r.on("error", ko);
  });
}

export function adresseAcceptee(url: URL) {
  return /^https?:$/.test(url.protocol) && !url.port && !url.username && !isIP(url.hostname.replace(/^\[|\]$/g, "")) && url.hostname.includes(".");
}

async function ouvrir(adresse: string): Promise<Reponse> {
  let url = new URL(adresse);
  for (let i = 0; i < 5; i++) {
    if (!adresseAcceptee(url)) throw new Error("adresse refusée");
    const r = await demander(url);
    if (r.statut >= 300 && r.statut < 400 && r.vers) {
      url = new URL(r.vers, url);
      continue;
    }
    return { statut: r.statut, url: url.href, texte: decoder(r.corps, r.type), html: /html/i.test(r.type) || !r.type };
  }
  throw new Error("trop de redirections");
}

const ENTITES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", eacute: "é", egrave: "è", ecirc: "ê", agrave: "à", ccedil: "ç", ocirc: "ô", rsquo: "’", laquo: "«", raquo: "»", euro: "€" };
const net = (t: string) =>
  t
    .replace(/<[^>]*>/g, " ")
    .replace(/&(?:#(\d{1,6})|#x([0-9a-f]{1,5})|(\w+));/gi, (tout, d, h, nom) => {
      const n = d ? Number(d) : h ? parseInt(h, 16) : 0;
      return n && n <= 0x10ffff ? String.fromCodePoint(n) : (ENTITES[nom?.toLowerCase()] ?? tout);
    })
    .replace(/\s+/g, " ")
    .trim();

function attribut(balise: string, nom: string): string | null {
  const m = new RegExp(`\\s${nom}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, "i").exec(balise);
  return m ? net(m[1] ?? m[2] ?? m[3] ?? "") : null;
}

export type PageLue = {
  url: string;
  erreur?: string;
  titre?: string;
  description?: string | null;
  robots?: string | null;
  h1?: string[];
  images?: number;
  images_sans_description?: number;
  donnees_structurees?: boolean;
  texte?: string;
  texte_coupe?: boolean;
};

// Ce qui se voit (le texte) et ce qui ne se voit pas (titre d'onglet, description, titres du code).
export function lireHtml(url: string, source: string): PageLue {
  const html = source.replace(/<!--[\s\S]*?-->/g, " ");
  const metas = html.match(/<meta\b[^>]*>/gi) ?? [];
  const meta = (nom: string) => {
    const b = metas.find((m) => attribut(m, "name")?.toLowerCase() === nom);
    return b ? attribut(b, "content") : null;
  };
  const images = html.match(/<img\b[^>]*>/gi) ?? [];
  const corps = html.replace(/<(script|style|noscript|svg|template|head)\b[\s\S]*?<\/\1\s*>/gi, " ");
  const texte = net(corps);
  return {
    url,
    titre: net(/<title\b[^>]*>([\s\S]*?)<\/title>/i.exec(html)?.[1] ?? "").slice(0, 300),
    description: meta("description")?.slice(0, 600) ?? null,
    robots: meta("robots")?.slice(0, 100) ?? null,
    h1: [...corps.matchAll(/<h1\b[^>]*>([\s\S]*?)<\/h1>/gi)].map((m) => net(m[1]).slice(0, 200)).slice(0, 6),
    images: images.length,
    images_sans_description: images.filter((i) => !attribut(i, "alt")).length,
    donnees_structurees: /<script[^>]+ld\+json/i.test(html),
    texte: texte.slice(0, TEXTE_MAX),
    texte_coupe: texte.length > TEXTE_MAX,
  };
}

export type SiteLu = { pages: PageLue[]; plan: string; robots: string };

const sansWww = (h: string) => h.toLowerCase().replace(/^www\./, "");

// L'accueil et les pages citées dans le dossier (4 au plus), le plan du site et robots.txt.
export async function lireSite(domaine: string, liens: string[]): Promise<SiteLu> {
  const accueil = `https://${domaine.replace(/^https?:\/\//i, "")}`;
  const hote = sansWww(new URL(accueil).hostname);
  const memeSite = liens.filter((l) => URL.canParse(l) && sansWww(new URL(l).hostname) === hote);
  const cle = (u: string) => sansWww(new URL(u).hostname) + new URL(u).pathname.replace(/\/$/, "") + new URL(u).search;
  const vues = new Set<string>();
  const adresses = [accueil, ...memeSite].filter((u) => !vues.has(cle(u)) && vues.add(cle(u))).slice(0, 4);

  const page = async (u: string): Promise<PageLue> => {
    try {
      const r = await ouvrir(u).catch((e) => {
        if (u.startsWith("https:")) return ouvrir(u.replace(/^https:/, "http:"));
        throw e;
      });
      if (r.statut >= 400) return { url: u, erreur: `la page répond par une erreur ${r.statut}` };
      if (!r.html) return { url: u, erreur: "ce n'est pas une page web" };
      return lireHtml(r.url, r.texte);
    } catch {
      return { url: u, erreur: "page impossible à ouvrir" };
    }
  };
  const fichier = (chemin: string) => ouvrir(new URL(chemin, accueil).href).catch(() => null);
  const [pages, plan, robots] = await Promise.all([Promise.all(adresses.map(page)), fichier("/sitemap.xml"), fichier("/robots.txt")]);
  return {
    pages,
    plan: !plan ? "adresse /sitemap.xml impossible à ouvrir" : plan.statut === 200 && /<(urlset|sitemapindex)/i.test(plan.texte) ? "trouvé à /sitemap.xml" : "rien à /sitemap.xml (il peut être ailleurs)",
    robots: robots?.statut === 200 && !/<html/i.test(robots.texte) ? robots.texte.slice(0, 1500) : "pas de fichier lisible",
  };
}
