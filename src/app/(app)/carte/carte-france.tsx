"use client";

import "leaflet/dist/leaflet.css";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import type { LayerGroup, Map as CarteLeaflet } from "leaflet";
import {
  GROUPES,
  groupe,
  type Groupe,
  type PointEntreprise,
  type ZoneCommune,
  type ZoneDepartement,
} from "@/lib/carte-statuts";

type Commune = { code: string; nom: string; departement: string; centre: [number, number] };
type Props = {
  points: PointEntreprise[];
  zones: ZoneCommune[];
  communes: Commune[];
  departements: ZoneDepartement[];
  libelles: Record<string, string>;
};

// À partir de ce zoom, une pastille par entreprise au lieu d'une bulle par commune.
const DETAIL = 14;
const ROUGE = "#ef4444";
const TOUS = Object.keys(GROUPES) as Groupe[];

const esc = (t: string) =>
  t.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const pluriel = (n: number, mot: string) => `${n} ${mot}${n > 1 ? "s" : ""}`;

// Un ensemble d'entreprises résumé par avancement et par métier.
function resume(points: PointEntreprise[]) {
  const parGroupe: Record<Groupe, number> = { a_appeler: 0, en_cours: 0, clients: 0, ecartes: 0 };
  const parMetier = new Map<string, { total: number; contactes: number }>();
  for (const p of points) {
    const g = groupe(p.statut);
    parGroupe[g]++;
    const m = parMetier.get(p.metier) ?? { total: 0, contactes: 0 };
    m.total++;
    if (g !== "a_appeler") m.contactes++;
    parMetier.set(p.metier, m);
  }
  const contactes = points.length - parGroupe.a_appeler;
  return { parGroupe, contactes, parMetier: [...parMetier.entries()].sort((a, b) => b[1].total - a[1].total) };
}

// Le tour d'une bulle : une part de couleur par avancement (gris, orange, vert, rose).
function fondBulle(parGroupe: Record<Groupe, number>, total: number) {
  let debut = 0;
  const parts = TOUS.filter((g) => parGroupe[g] > 0).map((g) => {
    const fin = debut + (parGroupe[g] / total) * 100;
    const part = `${GROUPES[g].couleur} ${debut}% ${fin}%`;
    debut = fin;
    return part;
  });
  return `conic-gradient(${parts.join(", ")})`;
}

function regrouperParCommune(points: PointEntreprise[]) {
  const m = new Map<string, PointEntreprise[]>();
  for (const p of points) m.set(p.commune, [...(m.get(p.commune) ?? []), p]);
  return m;
}

export function CarteFrance({ points, zones, communes, departements, libelles }: Props) {
  const router = useRouter();
  const conteneur = useRef<HTMLDivElement>(null);
  const carte = useRef<CarteLeaflet | null>(null);
  const leaflet = useRef<typeof import("leaflet") | null>(null);
  const calques = useRef<LayerGroup | null>(null);
  const [pret, setPret] = useState(false);
  const [zoom, setZoom] = useState(6);
  const [metier, setMetier] = useState("");
  const [visibles, setVisibles] = useState<Set<Groupe>>(() => new Set(TOUS));
  const [voirZones, setVoirZones] = useState(true);

  const metiers = useMemo(
    () => [...new Set([...points.map((p) => p.metier), ...zones.flatMap((z) => z.recherches.map((r) => r.metier))])].sort(),
    [points, zones],
  );
  const filtres = useMemo(
    () => points.filter((p) => (!metier || p.metier === metier) && visibles.has(groupe(p.statut))),
    [points, metier, visibles],
  );
  const zonesFiltrees = useMemo(
    () =>
      zones
        .map((z) => ({ ...z, recherches: z.recherches.filter((r) => !metier || r.metier === metier) }))
        .filter((z) => z.recherches.length > 0),
    [zones, metier],
  );
  const communeParCode = useMemo(() => new Map(communes.map((c) => [c.code, c])), [communes]);

  // La carte est créée une seule fois (Leaflet ne fonctionne que dans le navigateur).
  useEffect(() => {
    let annule = false;
    const div = conteneur.current;
    import("leaflet").then((mod) => {
      const L = (mod as unknown as { default?: typeof mod }).default ?? mod;
      if (annule || !div) return;
      leaflet.current = L;
      const map = L.map(div, { center: [46.6, 2.4], zoom: 6, minZoom: 5, maxZoom: 18, zoomSnap: 0.5 });
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution:
          '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> · contours <a href="https://www.data.gouv.fr/">Etalab</a>',
      }).addTo(map);
      calques.current = L.layerGroup().addTo(map);
      map.on("zoomend", () => setZoom(map.getZoom()));
      // On cadre sur ce qui a déjà été fait ; sinon, toute la France.
      if (communes.length) map.fitBounds(L.latLngBounds(communes.map((c) => c.centre)).pad(0.6), { maxZoom: 9.5 });
      carte.current = map;
      setZoom(map.getZoom());
      setPret(true);
    });
    // Les liens dans les fenêtres de la carte : « Zoomer ici » et « Ouvrir la fiche ».
    const clic = (e: MouseEvent) => {
      const lien = (e.target as HTMLElement).closest("a[data-zoom], a[data-fiche]") as HTMLAnchorElement | null;
      if (!lien) return;
      e.preventDefault();
      if (lien.dataset.fiche) router.push(`/prospects/${lien.dataset.fiche}`);
      else {
        const [lat, lng] = lien.dataset.zoom!.split(",").map(Number);
        carte.current?.closePopup();
        carte.current?.flyTo([lat, lng], DETAIL);
      }
    };
    div?.addEventListener("click", clic);
    return () => {
      annule = true;
      div?.removeEventListener("click", clic);
      carte.current?.remove();
      carte.current = null;
    };
  }, [communes, router]);

  // Les calques, redessinés quand les filtres ou le zoom changent.
  useEffect(() => {
    const L = leaflet.current;
    const groupeCalques = calques.current;
    if (!pret || !L || !groupeCalques) return;
    groupeCalques.clearLayers();

    // Vue large : les départements où on a déjà travaillé, en rouge léger.
    if (voirZones && zoom < 10) {
      for (const d of departements) {
        if (!d.contour) continue;
        const dansDep = filtres.filter((p) => communeParCode.get(p.commune)?.departement === d.code);
        const nbRecherches = zonesFiltrees.filter((z) => z.departement === d.code).reduce((s, z) => s + z.recherches.length, 0);
        if (!dansDep.length && !nbRecherches) continue;
        const { contactes } = resume(dansDep);
        L.geoJSON(d.contour as GeoJSON.GeoJsonObject, {
          style: { color: ROUGE, weight: 1.5, opacity: 0.8, fillColor: ROUGE, fillOpacity: 0.1 },
        })
          .bindTooltip(
            `<b>${esc(d.code)} · ${esc(d.nom)}</b><br>${pluriel(dansDep.length, "entreprise")}, ${contactes} contactée${
              contactes > 1 ? "s" : ""
            }<br>${pluriel(nbRecherches, "recherche")}`,
            { sticky: true },
          )
          .addTo(groupeCalques);
      }
    }

    // Les communes déjà recherchées, en rouge, avec ce qui y a été cherché.
    if (voirZones) {
      for (const z of zonesFiltrees) {
        const parMetier = new Map<string, { fois: number; trouves: number; le: string }>();
        for (const r of z.recherches) {
          const m = parMetier.get(r.metier) ?? { fois: 0, trouves: 0, le: r.le };
          m.fois++;
          m.trouves = Math.max(m.trouves, r.trouves);
          parMetier.set(r.metier, m);
        }
        const html =
          `<b>${esc(z.nom)}</b> · déjà recherchée<br>` +
          [...parMetier.entries()]
            .map(([m, v]) => `${esc(m)} : ${pluriel(v.trouves, "trouvée")}${v.fois > 1 ? ` (${v.fois} fois)` : ""}, le ${esc(v.le)}`)
            .join("<br>");
        if (z.contour) {
          L.geoJSON(z.contour as GeoJSON.GeoJsonObject, {
            style: { color: ROUGE, weight: 2, fillColor: ROUGE, fillOpacity: zoom < 10 ? 0.4 : 0.12 },
          })
            .bindPopup(html, { maxWidth: 340 })
            .addTo(groupeCalques);
        }
        const rayon = Math.max(...z.recherches.map((r) => r.rayon));
        if (rayon > 0) {
          L.circle(z.centre, { radius: rayon * 1000, color: ROUGE, weight: 1.5, dashArray: "6 6", fill: false, interactive: false }).addTo(
            groupeCalques,
          );
        }
      }
    }

    // Les entreprises : une bulle par commune de loin, une pastille par entreprise de près.
    if (zoom < DETAIL) {
      for (const [code, liste] of regrouperParCommune(filtres)) {
        const c = communeParCode.get(code);
        if (!c) continue;
        const { parGroupe, contactes, parMetier } = resume(liste);
        const n = liste.length;
        const taille = Math.round(Math.min(64, 30 + Math.sqrt(n) * 2.5));
        const icon = L.divIcon({
          className: "",
          iconSize: [taille, taille],
          html: `<div class="bulle-carte" style="width:${taille}px;height:${taille}px;background:${fondBulle(parGroupe, n)}"><span style="width:${
            taille - 10
          }px;height:${taille - 10}px">${n}</span></div>`,
        });
        const html =
          `<b>${esc(c.nom)}</b><br>${pluriel(n, "entreprise")}, ${contactes} contactée${contactes > 1 ? "s" : ""}` +
          `<div style="margin:6px 0;border-top:1px solid oklch(30% 0 none)"></div>` +
          parMetier
            .map(
              ([m, v]) =>
                `${esc(m)} : <b>${v.total}</b>${
                  v.contactes ? ` <span style="color:${GROUPES.en_cours.couleur}">(${v.contactes} contacté${v.contactes > 1 ? "s" : ""})</span>` : ""
                }`,
            )
            .join("<br>") +
          `<br><a href="#" data-zoom="${c.centre.join(",")}">Zoomer pour voir chaque entreprise</a>`;
        L.marker(c.centre, { icon, title: `${c.nom} : ${n}` }).bindPopup(html, { maxWidth: 340 }).addTo(groupeCalques);
      }
    } else {
      for (const p of filtres) {
        L.circleMarker([p.lat, p.lng], {
          radius: 7,
          color: "#0a0a0a",
          weight: 1.5,
          fillColor: GROUPES[groupe(p.statut)].couleur,
          fillOpacity: 0.95,
        })
          .bindPopup(
            `<b>${esc(p.nom)}</b><br>${esc(p.metier)}<br>${esc(libelles[p.statut] ?? p.statut)}<br><a href="/prospects/${
              p.id
            }" data-fiche="${p.id}">Ouvrir la fiche</a>`,
          )
          .addTo(groupeCalques);
      }
    }
  }, [pret, zoom, filtres, zonesFiltrees, voirZones, departements, communeParCode, libelles]);

  // Le résumé sous la carte : par département, puis par commune.
  const parDepartement = useMemo(() => {
    const parCommune = regrouperParCommune(filtres);
    const codes = new Set([...parCommune.keys(), ...zonesFiltrees.map((z) => z.code)]);
    const deps = new Map<string, { code: string; nom: string; communes: { commune: Commune; liste: PointEntreprise[]; recherches: number }[] }>();
    for (const code of codes) {
      const commune = communeParCode.get(code);
      if (!commune) continue;
      const dep = deps.get(commune.departement) ?? {
        code: commune.departement,
        nom: departements.find((d) => d.code === commune.departement)?.nom ?? "",
        communes: [],
      };
      dep.communes.push({
        commune,
        liste: parCommune.get(code) ?? [],
        recherches: zonesFiltrees.find((z) => z.code === code)?.recherches.length ?? 0,
      });
      deps.set(dep.code, dep);
    }
    return [...deps.values()].sort((a, b) => a.code.localeCompare(b.code));
  }, [filtres, zonesFiltrees, communeParCode, departements]);

  const basculer = (g: Groupe) =>
    setVisibles((v) => {
      const n = new Set(v);
      if (n.has(g)) n.delete(g);
      else n.add(g);
      return n;
    });

  return (
    <>
      <div className="mt-6 flex flex-wrap items-center gap-3">
        <select
          value={metier}
          onChange={(e) => setMetier(e.target.value)}
          className="rounded-lg border border-neutral-300 bg-transparent px-3 py-2 text-sm"
          aria-label="Métier"
        >
          <option value="">Tous les métiers</option>
          {metiers.map((m) => (
            <option key={m} value={m}>
              {m}
            </option>
          ))}
        </select>
        {TOUS.map((g) => (
          <button
            key={g}
            type="button"
            onClick={() => basculer(g)}
            aria-pressed={visibles.has(g)}
            className={`flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm ${
              visibles.has(g) ? "border-neutral-300" : "border-neutral-200 text-neutral-500 line-through"
            }`}
          >
            <span className="h-3 w-3 rounded-full" style={{ background: GROUPES[g].couleur }} />
            {GROUPES[g].libelle}
          </button>
        ))}
        <button
          type="button"
          onClick={() => setVoirZones((v) => !v)}
          aria-pressed={voirZones}
          className={`flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm ${
            voirZones ? "border-neutral-300" : "border-neutral-200 text-neutral-500 line-through"
          }`}
        >
          <span className="h-3 w-3 rounded-sm border-2" style={{ borderColor: ROUGE, background: `${ROUGE}55` }} />
          Zones déjà recherchées
        </button>
      </div>

      <div className="relative isolate mt-4 overflow-hidden rounded-2xl border border-neutral-200">
        <div ref={conteneur} className="carte-sombre h-[65vh] min-h-[420px] w-full" />
        {points.length === 0 && zones.length === 0 && (
          <p className="absolute inset-x-0 top-4 z-[1000] mx-auto w-fit rounded-lg bg-[var(--background)] px-4 py-2 text-sm shadow">
            Rien sur la carte pour l&apos;instant : lance une recherche pour commencer.
          </p>
        )}
      </div>

      {parDepartement.length > 0 && (
        <section className="mt-8">
          <h2 className="text-lg font-semibold">Par zone</h2>
          <div className="mt-3 grid gap-4 md:grid-cols-2">
            {parDepartement.map((d) => {
              const toutes = d.communes.flatMap((c) => c.liste);
              const r = resume(toutes);
              return (
                <div key={d.code} className="rounded-2xl border border-neutral-200 p-5">
                  <p className="font-medium">
                    {d.code} · {d.nom}
                  </p>
                  <p className="text-sm text-neutral-600">
                    {pluriel(toutes.length, "entreprise")}, {r.contactes} contactée{r.contactes > 1 ? "s" : ""}
                  </p>
                  <ul className="mt-3 flex flex-col gap-3">
                    {d.communes
                      .sort((a, b) => b.liste.length - a.liste.length)
                      .map(({ commune, liste, recherches }) => {
                        const rc = resume(liste);
                        return (
                          <li key={commune.code} className="border-t border-neutral-100 pt-3 text-sm">
                            <div className="flex items-center justify-between gap-3">
                              <span className="font-medium">
                                {commune.nom}
                                {recherches > 0 && (
                                  <span className="ml-2 rounded-full bg-red-500/15 px-2 py-0.5 text-xs font-normal text-red-400">
                                    {pluriel(recherches, "recherche")}
                                  </span>
                                )}
                              </span>
                              <button
                                type="button"
                                onClick={() => {
                                  carte.current?.flyTo(commune.centre, 13);
                                  conteneur.current?.scrollIntoView({ behavior: "smooth", block: "center" });
                                }}
                                className="text-neutral-500 underline hover:text-neutral-900"
                              >
                                Voir sur la carte
                              </button>
                            </div>
                            <ul className="mt-1 text-neutral-600">
                              {rc.parMetier.map(([m, v]) => (
                                <li key={m}>
                                  {m} : {v.total}
                                  {v.contactes > 0 && (
                                    <span style={{ color: GROUPES.en_cours.couleur }}>
                                      {" "}
                                      ({v.contactes} contacté{v.contactes > 1 ? "s" : ""})
                                    </span>
                                  )}
                                </li>
                              ))}
                            </ul>
                          </li>
                        );
                      })}
                  </ul>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </>
  );
}
