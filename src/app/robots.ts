import type { MetadataRoute } from "next";

// Pas de « Disallow » ici, c'est voulu : un moteur qui n'a pas le droit de lire une page ne voit pas
// son noindex, et peut quand même afficher son adresse. Le blocage est dans lib/indexation.ts.
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", allow: "/" } };
}
