import Link from "next/link";
import { Suspense } from "react";
import { Avis } from "@/components/avis";
import { OngletsTrouver } from "@/components/onglets";
import { Squelette } from "@/components/squelette";
import { connection } from "next/server";
import { MenuPoints, STYLE_ACTION } from "@/components/menu-points";
import { monProfil } from "@/lib/profil";
import { STATUTS_PROSPECT, dateCourte, estSuivie, libelleTranche, nomPropre } from "@/lib/recherches";
import { createClient } from "@/lib/supabase/server";
import { arreterPartage, attribuer, liberer } from "./actions";
import { Prendre } from "./prendre";

type Ligne = {
  id: string;
  nom: string;
  metier: string | null;
  ville: string | null;
  code_postal: string | null;
  donnees: { registre?: { tranche_effectif_salarie?: string } } | null;
  partage_le: string | null;
  statut?: string;
  attribue_a?: string | null;
  reserve_a?: string | null;
  reserve_jusqu_au?: string | null;
};
type Membre = { email: string; nom: string | null };

export default function ListePartageePage() {
  return (
    <div className="flex flex-1 flex-col">
      <main className="page">
        <Suspense fallback={<Squelette className="mt-6" />}>
          <Contenu />
        </Suspense>
        <Avis />
      </main>
    </div>
  );
}

async function Contenu() {
  await connection();
  const profil = await monProfil();
  const admin = profil?.role === "admin";
  return (
    <>
      <OngletsTrouver admin={admin} />
      {admin ? <VueAdmin /> : <VueAppelant email={profil?.email ?? ""} />}
    </>
  );
}

// Les appelants : les entreprises libres à prendre, puis celles qu'ils ont prises.
async function VueAppelant({ email }: { email: string }) {
  const supabase = await createClient();
  const [{ data: libres }, { data: miennes }] = await Promise.all([
    supabase.rpc("liste_partagee"),
    supabase
      .from("prospects")
      .select("id, nom, metier, ville, code_postal, donnees, partage_le, statut, reserve_jusqu_au")
      .eq("attribue_a", email.toLowerCase() || "-")
      .gt("reserve_jusqu_au", new Date().toISOString())
      .order("attribue_le", { ascending: false })
      .limit(100),
  ]);
  const a = (libres ?? []) as Ligne[];
  const m = (miennes ?? []) as Ligne[];
  return (
    <>
      <div className="flex flex-col gap-2">
        <h1>
          {a.length === 0 ? "Rien à prendre pour l'instant" : `${a.length} entreprise${a.length > 1 ? "s repérées" : " repérée"} pour toi`}
        </h1>
        <p className="max-w-3xl text-lg text-doux">
          {a.length === 0
            ? "Jerem et Kylian en ajoutent souvent. Repasse plus tard, ou lance ta propre recherche."
            : "Jerem et Kylian les ont choisies. Prends celles que tu veux : elles sont à toi pendant 15 jours, puis redeviennent libres si tu n'as noté aucun appel."}
        </p>
      </div>
      <Prendre
        libres={a.map((l) => ({
          id: l.id,
          nom: nomPropre(l.nom),
          detail: [l.metier, libelleTranche(l.donnees?.registre?.tranche_effectif_salarie)].filter((x) => x && x !== "—").join(", "),
          lieu: [nomPropre(l.ville), l.code_postal].filter(Boolean).join(" "),
        }))}
      />
      {a.length === 0 && (
        <Link href="/recherches" className="bouton bouton-grand self-start">
          Lancer une recherche
        </Link>
      )}
      {m.length > 0 && (
        <section className="carte">
          <h2>Celles que tu as prises</h2>
          <Tableau
            lignes={m}
            lien
            fin={(l) => <span className="pastille">{STATUTS_PROSPECT[l.statut ?? ""] ?? l.statut}</span>}
          />
        </section>
      )}
    </>
  );
}

// Les admins : tout ce qui est dans la liste partagée, libre ou déjà pris.
async function VueAdmin() {
  const supabase = await createClient();
  const [{ data }, { data: equipe }] = await Promise.all([
    supabase
      .from("prospects")
      .select("id, nom, metier, ville, code_postal, donnees, partage_le, statut, attribue_a, reserve_a, reserve_jusqu_au")
      .not("partage_le", "is", null)
      .order("partage_le", { ascending: false })
      .limit(300),
    supabase.from("equipe").select("email, nom").order("nom"),
  ]);
  const lignes = (data ?? []) as Ligne[];
  const membres = (equipe ?? []) as Membre[];
  const nom = (email: string | null | undefined) =>
    membres.find((x) => x.email.toLowerCase() === (email ?? "").toLowerCase())?.nom || email || "";
  const libres = lignes.filter((l) => !estSuivie(l));
  const prises = lignes.filter((l) => estSuivie(l));

  const choixAppelant = (l: Ligne) => (
    <form action={attribuer} className="flex flex-col gap-2 px-3 py-2">
      <input type="hidden" name="id" value={l.id} />
      <label className="text-xs text-neutral-500" htmlFor={`qui-${l.id}`}>
        Attribuer à
      </label>
      <div className="flex gap-2">
        <select
          id={`qui-${l.id}`}
          name="email"
          defaultValue=""
          required
          className="min-w-0 flex-1 rounded-lg border border-neutral-300 bg-transparent px-2 py-1.5"
        >
          <option value="" disabled>
            Choisir…
          </option>
          {membres
            .filter((x) => x.email.toLowerCase() !== (l.reserve_a ?? "").toLowerCase())
            .map((x) => (
              <option key={x.email} value={x.email}>
                {x.nom || x.email}
              </option>
            ))}
        </select>
        <button type="submit" className="rounded-lg bg-neutral-900 px-3 py-1.5 font-medium text-white">
          OK
        </button>
      </div>
    </form>
  );

  return (
    <>
      <h1>Liste partagée</h1>
      <p className="max-w-3xl text-doux">
        Les entreprises que vous avez repérées. Les appelants les prennent eux-mêmes, ou vous les attribuez à
        quelqu&apos;un. Sans appel noté pendant 15 jours, elles redeviennent libres. Seuls les responsables voient cette vue complète.
      </p>
      <p className="text-base text-doux">
        Pour en ajouter : bouton ⋯ → « Mettre dans la liste partagée », dans{" "}
        <Link href="/appels" className="underline">
          Appels du jour
        </Link>
        ,{" "}
        <Link href="/prospects" className="underline">
          Prospects
        </Link>{" "}
        ou sur la fiche d&apos;une entreprise.
      </p>

      <h2 className="mt-8 text-lg font-semibold">Libres ({libres.length})</h2>
      {libres.length === 0 ? (
        <p className="mt-2 text-sm text-neutral-500">Aucune entreprise libre pour l&apos;instant.</p>
      ) : (
        <Tableau
          lignes={libres}
          lien
          fin={(l) => (
            <div className="flex items-center justify-end gap-2">
              <span className="text-xs whitespace-nowrap text-neutral-500">ajoutée le {dateCourte(l.partage_le!)}</span>
              <MenuPoints>
                {choixAppelant(l)}
                <form action={arreterPartage}>
                  <input type="hidden" name="id" value={l.id} />
                  <button type="submit" className={STYLE_ACTION}>
                    Retirer de la liste partagée
                  </button>
                </form>
              </MenuPoints>
            </div>
          )}
        />
      )}

      <h2 className="mt-10 text-lg font-semibold">Prises ({prises.length})</h2>
      {prises.length === 0 ? (
        <p className="mt-2 text-sm text-neutral-500">Personne n&apos;en a encore pris.</p>
      ) : (
        <Tableau
          lignes={prises}
          lien
          fin={(l) => (
            <div className="flex items-center justify-end gap-2">
              <span className="text-xs text-neutral-600">
                <span className="font-medium">{nom(l.reserve_a)}</span>
                <span className="text-neutral-500"> · jusqu&apos;au {dateCourte(l.reserve_jusqu_au!)}</span>
                <span className="block text-neutral-500">{STATUTS_PROSPECT[l.statut ?? ""] ?? l.statut}</span>
              </span>
              <MenuPoints>
                {choixAppelant(l)}
                <form action={liberer}>
                  <input type="hidden" name="id" value={l.id} />
                  <button type="submit" className={STYLE_ACTION}>
                    Remettre en libre
                  </button>
                </form>
                <form action={arreterPartage}>
                  <input type="hidden" name="id" value={l.id} />
                  <button type="submit" className={STYLE_ACTION}>
                    Retirer de la liste partagée
                  </button>
                </form>
              </MenuPoints>
            </div>
          )}
        />
      )}
    </>
  );
}

function Tableau({ lignes, fin, lien }: { lignes: Ligne[]; fin: (l: Ligne) => React.ReactNode; lien?: boolean }) {
  return (
    <div className="mt-3 overflow-x-auto">
      <table className="w-full text-left text-sm">
        <thead className="border-b border-neutral-200 text-neutral-500">
          <tr>
            <th className="py-2 pr-4 font-normal">Entreprise</th>
            <th className="py-2 pr-4 font-normal">Ville</th>
            <th className="py-2 pr-4 font-normal">Effectif</th>
            <th className="py-2 font-normal" />
          </tr>
        </thead>
        <tbody>
          {lignes.map((l) => (
            <tr key={l.id} className="border-b border-neutral-100">
              <td className="py-2 pr-4">
                {lien ? (
                  <Link href={`/prospects/${l.id}`} className="font-medium hover:underline">
                    {nomPropre(l.nom)}
                  </Link>
                ) : (
                  <span className="font-medium">{nomPropre(l.nom)}</span>
                )}
                <span className="block text-xs text-neutral-500">{l.metier ?? ""}</span>
              </td>
              <td className="py-2 pr-4">
                {nomPropre(l.ville) || "—"}
                {l.code_postal && <span className="text-neutral-500"> ({l.code_postal})</span>}
              </td>
              <td className="py-2 pr-4 whitespace-nowrap">{libelleTranche(l.donnees?.registre?.tranche_effectif_salarie)}</td>
              <td className="py-2 text-right">{fin(l)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
