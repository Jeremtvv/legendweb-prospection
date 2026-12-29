import Link from "next/link";
import { Suspense } from "react";
import { OngletsDuRole } from "@/components/onglets-du-role";
import { Squelette } from "@/components/squelette";
import { connection } from "next/server";
import {
  STATUTS_PROSPECT,
  dateCourte,
  libelleNaf,
  libelleTranche,
  nomPropre,
} from "@/lib/recherches";
import { createClient } from "@/lib/supabase/server";
import { MenuPoints, STYLE_ACTION } from "@/components/menu-points";
import { monProfil } from "@/lib/profil";
import { partager } from "@/app/(app)/liste-partagee/actions";

const PAR_PAGE = 50;

// Tris proposés : la colonne de la table et le sens.
const TRIS: Record<string, { libelle: string; colonne: string; croissant: boolean }> = {
  nom: { libelle: "Nom (A → Z)", colonne: "nom", croissant: true },
  recent: { libelle: "Trouvés récemment", colonne: "cree_le", croissant: false },
  ville: { libelle: "Ville", colonne: "ville", croissant: true },
  metier: { libelle: "Métier", colonne: "metier", croissant: true },
  statut: { libelle: "Statut", colonne: "statut", croissant: true },
};

type Filtres = { q: string; metier: string; ville: string; statut: string; tri: string; page: number };
type Registre = {
  nom_complet?: string;
  tranche_effectif_salarie?: string;
  dirigeants?: { nom?: string; prenoms?: string; denomination?: string }[];
};

function lireFiltres(sp: Record<string, string | string[] | undefined>): Filtres {
  const un = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v ?? "").trim();
  const tri = un(sp.tri);
  const statut = un(sp.statut);
  return {
    q: un(sp.q).slice(0, 100),
    metier: un(sp.metier),
    ville: un(sp.ville),
    statut: statut in STATUTS_PROSPECT ? statut : "",
    tri: tri in TRIS ? tri : "nom",
    page: Math.max(1, Number.parseInt(un(sp.page), 10) || 1),
  };
}

// Adresse de la liste avec certains filtres changés (la page revient à 1 sauf demande contraire).
function lien(f: Filtres, changes: Partial<Filtres>) {
  const n = { ...f, page: 1, ...changes };
  const p = new URLSearchParams();
  if (n.q) p.set("q", n.q);
  if (n.metier) p.set("metier", n.metier);
  if (n.ville) p.set("ville", n.ville);
  if (n.statut) p.set("statut", n.statut);
  if (n.tri !== "nom") p.set("tri", n.tri);
  if (n.page > 1) p.set("page", String(n.page));
  const s = p.toString();
  return s ? `/prospects?${s}` : "/prospects";
}

export default function ProspectsPage(props: PageProps<"/prospects">) {
  return (
    <div className="flex flex-1 flex-col">
      <main className="page">
        <Suspense fallback={<div className="h-13" />}>
          <OngletsDuRole />
        </Suspense>
        <div>
        <h1 className="text-2xl font-semibold">Toutes les entreprises</h1>
        <p className="mt-1 text-neutral-600">
          Tout ce que tes recherches ont trouvé, sans doublon.
        </p>
        <Suspense fallback={<Squelette className="mt-6" />}>
          <Liste searchParams={props.searchParams} />
        </Suspense>
        </div>
      </main>
    </div>
  );
}

async function Liste({ searchParams }: Pick<PageProps<"/prospects">, "searchParams">) {
  await connection();
  const f = lireFiltres(await searchParams);
  const supabase = await createClient();
  const admin = (await monProfil())?.role === "admin";

  const tri = TRIS[f.tri];
  let requete = supabase
    .from("prospects")
    .select("id, nom, siren, adresse, code_postal, ville, code_naf, metier, statut, donnees, cree_le, partage_le, attribue_a", {
      count: "exact",
    });
  if (f.q) {
    // Nom affiché, raison sociale ou SIREN. Les caractères spéciaux du filtre sont retirés.
    const q = f.q.replace(/[,()*%\\"]/g, " ").trim();
    const chiffres = q.replace(/\s/g, "");
    const conditions = [`nom.ilike."*${q}*"`, `donnees->registre->>nom_complet.ilike."*${q}*"`];
    if (/^\d{3,9}$/.test(chiffres)) conditions.push(`siren.like.${chiffres}*`);
    if (q) requete = requete.or(conditions.join(","));
  }
  if (f.metier) requete = requete.eq("metier", f.metier);
  if (f.ville) requete = requete.eq("ville", f.ville);
  if (f.statut) requete = requete.eq("statut", f.statut);

  const debut = (f.page - 1) * PAR_PAGE;
  const [{ data, count, error }, { data: valeurs }] = await Promise.all([
    requete
      .order(tri.colonne, { ascending: tri.croissant, nullsFirst: false })
      .order("nom")
      .range(debut, debut + PAR_PAGE - 1),
    supabase.from("prospects_filtres").select("champ, valeur, nombre").order("valeur"),
  ]);

  const metiers = (valeurs ?? []).filter((v) => v.champ === "metier");
  const villes = (valeurs ?? []).filter((v) => v.champ === "ville");
  const total = count ?? data?.length ?? 0;
  const pages = Math.max(1, Math.ceil(total / PAR_PAGE));
  const filtre = !!(f.q || f.metier || f.ville || f.statut);

  return (
    <>
      <form
        action="/prospects"
        className="mt-6 grid gap-3 rounded-2xl border border-neutral-200 p-4 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_1fr_1fr_auto]"
      >
        <label className="flex flex-col gap-1 text-sm">
          Chercher
          <input
            type="search"
            name="q"
            defaultValue={f.q}
            placeholder="Nom ou SIREN"
            className="rounded-lg border border-neutral-300 px-3 py-2 outline-none focus:border-neutral-900"
          />
        </label>
        <Choix
          nom="metier"
          libelle="Métier"
          valeur={f.metier}
          tous="Tous les métiers"
          options={metiers.map((m) => ({ valeur: m.valeur, texte: `${m.valeur} (${m.nombre})` }))}
        />
        <Choix
          nom="ville"
          libelle="Ville"
          valeur={f.ville}
          tous="Toutes les villes"
          options={villes.map((v) => ({ valeur: v.valeur, texte: `${nomPropre(v.valeur)} (${v.nombre})` }))}
        />
        <Choix
          nom="statut"
          libelle="Statut"
          valeur={f.statut}
          tous="Tous les statuts"
          options={Object.entries(STATUTS_PROSPECT).map(([valeur, texte]) => ({ valeur, texte }))}
        />
        <Choix
          nom="tri"
          libelle="Trier par"
          valeur={f.tri}
          options={Object.entries(TRIS).map(([valeur, t]) => ({ valeur, texte: t.libelle }))}
        />
        <div className="flex items-end gap-3">
          <button type="submit" className="rounded-lg bg-neutral-900 px-4 py-2 font-medium text-white">
            Filtrer
          </button>
          {filtre && (
            <Link
              href={lien(f, { q: "", metier: "", ville: "", statut: "" })}
              className="pb-2 text-sm text-neutral-500 underline hover:text-neutral-900"
            >
              Tout effacer
            </Link>
          )}
        </div>
      </form>

      {error ? (
        <p className="mt-6 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-800">
          Lecture impossible : {error.message}
        </p>
      ) : !data?.length ? (
        <p className="mt-8 text-sm text-neutral-500">
          {filtre
            ? "Aucune entreprise ne correspond à ces filtres."
            : "Aucune entreprise pour l'instant : lance une recherche."}
        </p>
      ) : (
        <section className="mt-6">
          <p className="text-sm text-neutral-600">
            {total.toLocaleString("fr-FR")} entreprise{total > 1 ? "s" : ""}
            {pages > 1 && `, page ${f.page} sur ${pages}`}
          </p>
          <div className="mt-3 overflow-x-auto">
            <table className="tableau-court w-full text-left text-sm">
              <thead className="text-neutral-500">
                <tr>
                  <TriColonne f={f} tri="nom">Entreprise</TriColonne>
                  <TriColonne f={f} tri="metier">Métier</TriColonne>
                  <TriColonne f={f} tri="ville">Ville</TriColonne>
                  <th className="py-2 pr-4 font-medium">Effectif</th>
                  <th className="py-2 pr-4 font-medium">Dirigeant</th>
                  <TriColonne f={f} tri="statut">Statut</TriColonne>
                  <TriColonne f={f} tri="recent">Trouvé le</TriColonne>
                  {admin && <th className="py-2" />}
                </tr>
              </thead>
              <tbody>
                {data.map((p) => {
                  const registre = ((p.donnees as { registre?: Registre })?.registre ?? {}) as Registre;
                  const dirigeant = registre.dirigeants?.[0];
                  return (
                    <tr key={p.id} className="border-t border-neutral-200 align-top">
                      <td className="py-2 pr-4">
                        <Link href={`/prospects/${p.id}`} className="font-medium underline-offset-2 hover:underline">
                          {nomPropre(p.nom)}
                        </Link>
                        {p.metier && <span className="block text-xs text-doux md:hidden">{p.metier}</span>}
                        {registre.nom_complet && registre.nom_complet !== p.nom && (
                          <span className="block text-xs text-neutral-500">{registre.nom_complet}</span>
                        )}
                        {p.siren && (
                          <a
                            href={`https://annuaire-entreprises.data.gouv.fr/entreprise/${p.siren}`}
                            target="_blank"
                            rel="noreferrer"
                            className="block text-xs text-neutral-500 underline underline-offset-2 hover:text-neutral-900"
                          >
                            SIREN {p.siren}
                          </a>
                        )}
                      </td>
                      <td className="py-2 pr-4">
                        {p.metier ?? "—"}
                        {libelleNaf(p.code_naf) && libelleNaf(p.code_naf) !== p.metier && (
                          <span className="block text-xs text-neutral-500">{libelleNaf(p.code_naf)}</span>
                        )}
                      </td>
                      <td className="py-2 pr-4">
                        {nomPropre(p.ville) || "—"}
                        {p.code_postal && <span className="text-neutral-500"> ({p.code_postal})</span>}
                        {p.adresse && <span className="hidden text-xs text-neutral-500 md:block">{p.adresse}</span>}
                      </td>
                      <td className="py-2 pr-4 whitespace-nowrap">
                        {libelleTranche(registre.tranche_effectif_salarie)}
                      </td>
                      <td className="py-2 pr-4">
                        {dirigeant
                          ? dirigeant.denomination ??
                            `${nomPropre(dirigeant.prenoms?.split(" ")[0])} ${nomPropre(dirigeant.nom)}`
                          : "—"}
                      </td>
                      <td className="py-2 pr-4 md:whitespace-nowrap">
                        <span className="inline-block rounded-2xl bg-neutral-100 px-2.5 py-0.5 text-xs whitespace-nowrap">
                          {STATUTS_PROSPECT[p.statut] ?? p.statut}
                        </span>
                      </td>
                      <td className="py-2 whitespace-nowrap">{dateCourte(p.cree_le)}</td>
                      {admin && (
                        <td className="py-1 pl-2 text-right">
                          {p.partage_le && !p.attribue_a ? (
                            <span className="text-xs whitespace-nowrap text-neutral-500">Partagée</span>
                          ) : (
                            <MenuPoints>
                              <form action={partager}>
                                <input type="hidden" name="id" value={p.id} />
                                <button type="submit" className={STYLE_ACTION}>
                                  Mettre dans la liste partagée
                                  <span className="block text-xs text-neutral-500">Un appelant pourra la prendre</span>
                                </button>
                              </form>
                            </MenuPoints>
                          )}
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {pages > 1 && (
            <nav className="mt-4 flex gap-4 text-sm">
              {f.page > 1 && (
                <Link href={lien(f, { page: f.page - 1 })} className="underline">
                  ← Page précédente
                </Link>
              )}
              {f.page < pages && (
                <Link href={lien(f, { page: f.page + 1 })} className="underline">
                  Page suivante →
                </Link>
              )}
            </nav>
          )}
        </section>
      )}
    </>
  );
}

function Choix({
  nom,
  libelle,
  valeur,
  tous,
  options,
}: {
  nom: string;
  libelle: string;
  valeur: string;
  tous?: string;
  options: { valeur: string; texte: string }[];
}) {
  return (
    <label className="flex flex-col gap-1 text-sm">
      {libelle}
      <select
        name={nom}
        defaultValue={valeur}
        className="rounded-lg border border-neutral-300 px-3 py-2 outline-none focus:border-neutral-900"
      >
        {tous !== undefined && <option value="">{tous}</option>}
        {options.map((o) => (
          <option key={o.valeur} value={o.valeur}>
            {o.texte}
          </option>
        ))}
      </select>
    </label>
  );
}

// En-tête de colonne cliquable : trie la liste sur cette colonne.
function TriColonne({ f, tri, children }: { f: Filtres; tri: string; children: React.ReactNode }) {
  const actif = f.tri === tri;
  return (
    <th className="py-2 pr-4 font-medium">
      <Link href={lien(f, { tri })} className={actif ? "text-neutral-900" : "hover:text-neutral-900"}>
        {children}
        {actif && (TRIS[tri].croissant ? " ↑" : " ↓")}
      </Link>
    </th>
  );
}
