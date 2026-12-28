import { Suspense } from "react";
import { OngletsDuRole } from "@/components/onglets-du-role";
import { connection } from "next/server";
import { infosCommunes, zonesDepartements } from "@/lib/carte";
import type { PointEntreprise, ZoneCommune } from "@/lib/carte-statuts";
import { STATUTS_PROSPECT } from "@/lib/recherches";
import { createClient } from "@/lib/supabase/server";
import { CarteFrance } from "./carte-france";

export default function CartePage() {
  return (
    <div className="flex flex-1 flex-col">
      <main className="page">
        <Suspense fallback={<div className="h-13" />}>
          <OngletsDuRole />
        </Suspense>
        <div>
        <h1 className="text-2xl font-semibold">Carte</h1>
        <p className="mt-1 text-neutral-600">
          Où on a déjà cherché et appelé. En rouge, les communes déjà recherchées. Les bulles comptent les entreprises
          par commune ; zoome pour voir chaque entreprise.
        </p>
        <Suspense fallback={<div className="mt-6 h-[65vh] min-h-[420px] animate-pulse rounded-2xl bg-neutral-100" />}>
          <Donnees />
        </Suspense>
        </div>
      </main>
    </div>
  );
}

// Un petit décalage stable (d'après l'id) pour les entreprises sans coordonnées, autour du centre de leur commune.
function decalage(id: string) {
  let h = 0;
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) | 0;
  const angle = (h % 360) * (Math.PI / 180);
  const r = 0.004 + ((h >>> 8) % 100) / 100000;
  return [Math.sin(angle) * r, Math.cos(angle) * r * 1.5] as const;
}

async function Donnees() {
  await connection();
  const supabase = await createClient();
  const [{ data: prospects }, { data: recherches }] = await Promise.all([
    supabase
      .from("prospects")
      .select("id, nom, metier, statut, code_insee, lat:donnees->registre->>latitude, lng:donnees->registre->>longitude")
      .not("code_insee", "is", null)
      .limit(5000),
    supabase
      .from("recherches")
      .select("metier, code_insee, rayon_km, nb_trouves, cree_le")
      .not("code_insee", "is", null)
      .order("cree_le", { ascending: false })
      .limit(2000),
  ]);

  const codes = [
    ...new Set([...(prospects ?? []).map((p) => p.code_insee as string), ...(recherches ?? []).map((r) => r.code_insee as string)]),
  ];
  const infos = new Map((await infosCommunes(codes)).map((i) => [i.code, i]));

  const points: PointEntreprise[] = [];
  for (const p of prospects ?? []) {
    const commune = infos.get(p.code_insee as string);
    let lat = Number.parseFloat(String(p.lat ?? ""));
    let lng = Number.parseFloat(String(p.lng ?? ""));
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      if (!commune?.centre) continue;
      const [dy, dx] = decalage(p.id);
      lat = commune.centre[0] + dy;
      lng = commune.centre[1] + dx;
    }
    points.push({
      id: p.id,
      nom: p.nom,
      metier: p.metier ?? "Autre",
      statut: p.statut,
      lat,
      lng,
      commune: p.code_insee as string,
    });
  }

  const jour = new Intl.DateTimeFormat("fr-FR", { dateStyle: "short", timeZone: "Europe/Paris" });
  const zones = new Map<string, ZoneCommune>();
  for (const r of recherches ?? []) {
    const info = infos.get(r.code_insee as string);
    if (!info?.centre) continue;
    const zone = zones.get(info.code) ?? {
      code: info.code,
      nom: info.nom,
      departement: info.departement,
      centre: info.centre,
      contour: info.contour,
      recherches: [],
    };
    zone.recherches.push({ metier: r.metier ?? "—", trouves: r.nb_trouves ?? 0, le: jour.format(new Date(r.cree_le)), rayon: r.rayon_km ?? 0 });
    zones.set(info.code, zone);
  }

  const communes = [...infos.values()]
    .filter((i) => i.centre)
    .map((i) => ({ code: i.code, nom: i.nom, departement: i.departement, centre: i.centre! }));
  const departements = zonesDepartements(new Set(communes.map((c) => c.departement)));

  return (
    <CarteFrance
      points={points}
      zones={[...zones.values()]}
      communes={communes}
      departements={departements}
      libelles={STATUTS_PROSPECT}
    />
  );
}
