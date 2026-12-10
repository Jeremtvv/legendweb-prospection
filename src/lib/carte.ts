import { cacheLife } from "next/cache";
import departements from "@/data/departements.json";
import type { ZoneDepartement } from "@/lib/carte-statuts";

type InfoCommune = {
  code: string;
  nom: string;
  departement: string;
  centre: [number, number] | null;
  contour: GeoJSON.Geometry | null;
};

// Nom, centre et contour d'une commune (API officielle geo.api.gouv.fr), gardés en cache.
// Une erreur n'est pas gardée : on réessaiera à l'affichage suivant.
async function infoCommuneEnCache(code: string): Promise<InfoCommune> {
  "use cache";
  cacheLife("weeks");
  const r = await fetch(
    `https://geo.api.gouv.fr/communes/${encodeURIComponent(code)}?fields=nom,centre,contour,codeDepartement`,
    { signal: AbortSignal.timeout(8000) },
  );
  if (!r.ok) throw new Error(`geo.api.gouv.fr ${r.status}`);
  const c = (await r.json()) as {
    nom: string;
    codeDepartement: string;
    centre?: { coordinates: [number, number] };
    contour?: GeoJSON.Geometry;
  };
  return {
    code,
    nom: c.nom,
    departement: c.codeDepartement,
    centre: c.centre ? [c.centre.coordinates[1], c.centre.coordinates[0]] : null,
    contour: c.contour ?? null,
  };
}

export async function infoCommune(code: string): Promise<InfoCommune> {
  try {
    return await infoCommuneEnCache(code);
  } catch {
    const departement = code.startsWith("97") ? code.slice(0, 3) : code.slice(0, 2);
    return { code, nom: code, departement, centre: null, contour: null };
  }
}

// Plusieurs communes, quelques-unes à la fois pour ne pas surcharger l'API.
export async function infosCommunes(codes: string[]) {
  const resultat: InfoCommune[] = [];
  for (let i = 0; i < codes.length; i += 8) {
    resultat.push(...(await Promise.all(codes.slice(i, i + 8).map(infoCommune))));
  }
  return resultat;
}

// Contours des départements (données Etalab, simplifiées), seulement ceux demandés.
const DEPARTEMENTS = departements as unknown as {
  features: { properties: { code: string; nom: string }; geometry: GeoJSON.Geometry }[];
};
export function zonesDepartements(codes: Set<string>): ZoneDepartement[] {
  return DEPARTEMENTS.features
    .filter((f) => codes.has(f.properties.code))
    .map((f) => ({ code: f.properties.code, nom: f.properties.nom, contour: f.geometry }));
}

export function nomDepartement(code: string) {
  return DEPARTEMENTS.features.find((f) => f.properties.code === code)?.properties.nom ?? code;
}
