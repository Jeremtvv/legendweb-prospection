import type { NextConfig } from "next";
import { ACCUEIL_INDEXABLE, PAGES_INDEXABLES } from "./src/lib/indexation";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  // Le formulaire « Postuler » envoie un CV (4 Mo au plus, voir src/lib/cv.ts) ; la limite d'origine est 1 Mo.
  experimental: { serverActions: { bodySizeLimit: "4.5mb" } },
  // En-têtes de sécurité : pas d'affichage du site dans un cadre d'un autre site, pas de devinette de type,
  // pas d'adresse complète envoyée aux sites extérieurs, pas de caméra ni de micro.
  async headers() {
    return [
      {
        source: "/:chemin*",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Content-Security-Policy", value: "frame-ancestors 'none'; base-uri 'self'; form-action 'self'" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
          { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
        ],
      },
      // Au lancement seulement : ces pages remplacent le noindex ci-dessus (la dernière règle gagne).
      ...(ACCUEIL_INDEXABLE
        ? PAGES_INDEXABLES.map((source) => ({ source, headers: [{ key: "X-Robots-Tag", value: "all" }] }))
        : []),
    ];
  },
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
