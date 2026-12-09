import { type AnalyseSite, type Registre, dateJour, libelleForme, telephoneLisible, urlSite } from "@/lib/fiche";
import { dateCourte, nomPropre } from "@/lib/recherches";

// Ce qu'il faut pour saisir un client dans Legend Web (organisation, site et infos du site),
// plus le contact et l'origine du prospect.

export const COLONNES_EXPORT =
  "id, nom, siren, siret, adresse, code_postal, ville, metier, telephone, domaine, statut, donnees, cree_le";

export type ProspectExport = {
  id: string;
  nom: string;
  siren: string | null;
  siret: string | null;
  adresse: string | null;
  code_postal: string | null;
  ville: string | null;
  metier: string | null;
  telephone: string | null;
  domaine: string | null;
  statut: string;
  donnees: { registre?: Registre; site?: AnalyseSite } | null;
  cree_le: string;
};

export type Origine = {
  recherche?: { metier: string; ville: string; cree_le: string; auteur_email: string | null } | null;
  client?: { cree_le: string; auteur_email: string | null; note: string | null } | null;
};

const qui = (email: string | null | undefined) => (email ? email.split("@")[0] : "");

// Les champs dans l'ordre où on les saisit dans Legend Web.
export function champsExport(p: ProspectExport, o: Origine, lienFiche: string): [string, string][] {
  const reg = p.donnees?.registre ?? {};
  const site = p.donnees?.site;
  const dirigeant = (reg.dirigeants ?? []).find((d) => d.prenoms || d.nom || d.denomination);
  const nomDirigeant = dirigeant
    ? dirigeant.denomination ?? [nomPropre(dirigeant.prenoms), nomPropre(dirigeant.nom)].filter(Boolean).join(" ")
    : "";
  const forme = libelleForme(reg.nature_juridique);
  const r = o.recherche;
  const c = o.client;

  return [
    ["Nom de l'organisation", reg.nom_complet ?? p.nom],
    ["Type de compte", "Entreprise"],
    ["Adresse du site", p.domaine ? urlSite(p.domaine).replace(/\/+$/, "") : ""],
    ["Marque", p.nom],
    ["Ville", nomPropre(p.ville)],
    ["Activité", p.metier ?? ""],
    ["Langue", "Français"],
    ["Outil du site", site?.cms ?? ""],
    ["Dirigeant", nomDirigeant + (dirigeant?.qualite ? ` (${dirigeant.qualite})` : "")],
    ["Téléphone", telephoneLisible(p.telephone)],
    ["Email trouvé sur le site", (site?.emails ?? []).join(", ")],
    ["Adresse", [p.adresse, p.code_postal && !p.adresse?.includes(p.code_postal) ? p.code_postal : ""].filter(Boolean).join(" ")],
    ["SIREN", p.siren ?? ""],
    ["SIRET", p.siret ?? ""],
    ["Forme juridique", forme && forme !== "—" ? forme : ""],
    ["Création", dateJour(reg.date_creation) ?? ""],
    [
      "Source",
      r
        ? `Recherche « ${r.metier} à ${r.ville} » du ${dateCourte(r.cree_le)}${r.auteur_email ? ` par ${qui(r.auteur_email)}` : ""}, outil de prospection Legend Web`
        : "Outil de prospection Legend Web",
    ],
    [
      "Devenu client",
      c ? `${dateCourte(c.cree_le)}${c.auteur_email ? `, appel de ${qui(c.auteur_email)}` : ""}${c.note ? ` : ${c.note}` : ""}` : "",
    ],
    ["Fiche prospect", lienFiche],
  ];
}

// Fiche copiable : une ligne par champ rempli.
export function texteExport(champs: [string, string][]) {
  return champs
    .filter(([, v]) => v)
    .map(([k, v]) => `${k} : ${v}`)
    .join("\n");
}

// CSV lisible par Excel : point-virgule et BOM UTF-8 pour les accents.
export function csvExport(lignes: [string, string][][]) {
  if (!lignes.length) return "\uFEFF";
  const cellule = (v: string) => (/[";\n\r]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
  const entete = lignes[0].map(([k]) => cellule(k)).join(";");
  const corps = lignes.map((l) => l.map(([, v]) => cellule(v)).join(";"));
  return "\uFEFF" + [entete, ...corps].join("\r\n") + "\r\n";
}

type Client = Awaited<ReturnType<typeof import("@/lib/supabase/server").createClient>>;

// Prospects (tous les clients, ou un seul) avec leur première recherche et l'appel « client ».
export async function chargerExports(supabase: Client, id?: string) {
  let q = supabase.from("prospects").select(COLONNES_EXPORT).order("nom").limit(1000);
  q = id ? q.eq("id", id) : q.eq("statut", "client");
  const { data, error } = await q;
  if (error) throw new Error(error.message);
  const prospects = (data ?? []) as ProspectExport[];
  if (!prospects.length) return [];
  const ids = prospects.map((p) => p.id);
  const [{ data: liens }, { data: appels }] = await Promise.all([
    supabase
      .from("recherches_prospects")
      .select("prospect_id, recherches(metier, ville, cree_le, auteur_email)")
      .in("prospect_id", ids),
    supabase
      .from("appels")
      .select("prospect_id, cree_le, auteur_email, note")
      .eq("resultat", "client")
      .in("prospect_id", ids)
      .order("cree_le", { ascending: false }),
  ]);
  return prospects.map((p) => {
    const recherches = (liens ?? [])
      .filter((l) => l.prospect_id === p.id)
      .map((l) => l.recherches as unknown as NonNullable<Origine["recherche"]> | null)
      .filter((r): r is NonNullable<Origine["recherche"]> => r !== null)
      .sort((a, b) => a.cree_le.localeCompare(b.cree_le));
    const client = (appels ?? []).find((a) => a.prospect_id === p.id) ?? null;
    return { prospect: p, origine: { recherche: recherches[0] ?? null, client } as Origine };
  });
}
