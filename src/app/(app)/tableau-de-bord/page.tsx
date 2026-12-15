import Link from "next/link";
import { Suspense } from "react";
import { Squelette } from "@/components/squelette";
import { connection } from "next/server";
import { ProspectsChauds } from "@/components/prospects-chauds";
import { AccueilAppelant } from "@/components/accueil-appelant";
import { monProfil } from "@/lib/profil";
import { STATUTS_PROSPECT, STATUTS_RECHERCHE, dateCourte, nomPropre } from "@/lib/recherches";
import { createClient } from "@/lib/supabase/server";

export default function TableauDeBord() {
  return (
    <div className="flex flex-1 flex-col">
      <main className="mx-auto w-full max-w-5xl flex-1 p-6 md:p-10">
        <Suspense fallback={<Squelette className="" />}>
          <Contenu />
        </Suspense>
      </main>
    </div>
  );
}

function debutDeSemaine() {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return d.toISOString();
}

async function Contenu() {
  await connection();
  const profil = await monProfil();
  if (!profil) return null;
  const date = new Date().toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", timeZone: "Europe/Paris" });
  if (profil.role !== "admin") return <AccueilAppelant profil={profil} lundi={debutDeSemaine()} date={date} />;

  const supabase = await createClient();
  const [duJour, rappels, semaine, clients, recherches, derniersAppels] = await Promise.all([
    supabase.from("liste_du_jour").select("id", { count: "exact", head: true }),
    supabase.from("liste_du_jour").select("id", { count: "exact", head: true }).eq("rang", 1),
    supabase.from("appels").select("id", { count: "exact", head: true }).gte("cree_le", debutDeSemaine()),
    supabase.from("prospects").select("id", { count: "exact", head: true }).eq("statut", "client"),
    supabase
      .from("recherches")
      .select("id, metier, ville, statut, nb_nouveaux, cree_le")
      .order("cree_le", { ascending: false })
      .limit(5),
    supabase
      .from("appels")
      .select("id, resultat, cree_le, auteur_email, prospect_id, prospects(nom)")
      .order("cree_le", { ascending: false })
      .limit(5),
  ]);
  const aAppeler = duJour.count ?? 0;

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm text-neutral-500">
            {date}
          </p>
          <h1 className="mt-1 text-2xl font-semibold">Bonjour {profil.nom?.split(" ")[0]}</h1>
        </div>
        <div className="flex flex-wrap gap-3">
          <Link
            href="/recherches"
            className="rounded-lg border border-neutral-300 px-4 py-2.5 text-sm font-medium hover:bg-neutral-50"
          >
            Nouvelle recherche
          </Link>
          {aAppeler > 0 && (
            <Link
              href="/appels/mode"
              className="rounded-lg bg-emerald-700 px-4 py-2.5 text-sm font-medium text-white hover:bg-emerald-800"
            >
              Lancer le mode appel
            </Link>
          )}
        </div>
      </div>

      <div className="mt-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Chiffre valeur={aAppeler} label="à appeler aujourd'hui" href="/appels" accent="text-emerald-700" teinte="border-emerald-300 bg-emerald-50" />
        <Chiffre valeur={rappels.count ?? 0} label="à recontacter aujourd'hui" href="/appels" accent="text-amber-700" teinte="border-amber-200 bg-amber-50" />
        <Chiffre valeur={semaine.count ?? 0} label="appels cette semaine" accent="text-sky-300" teinte="border-sky-300/30 bg-sky-400/10" />
        <Chiffre valeur={clients.count ?? 0} label={clients.count === 1 ? "client" : "clients"} accent="text-teal-300" teinte="border-teal-300/30 bg-teal-400/10" href="/clients" />
      </div>

      <ProspectsChauds admin />

      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <Panneau titre="Dernières recherches" lien={{ href: "/recherches", label: "Tout voir" }}>
          {recherches.data?.length ? (
            <ul className="divide-y divide-neutral-200">
              {recherches.data.map((r) => (
                <li key={r.id}>
                  <Link href={`/recherches/${r.id}`} className="flex items-center justify-between gap-4 py-3 hover:opacity-80">
                    <span>
                      <span className="block text-sm font-medium">{r.metier}</span>
                      <span className="block text-xs text-neutral-500">
                        {r.ville} · {dateCourte(r.cree_le)}
                      </span>
                    </span>
                    <span className="text-right text-xs text-neutral-500">
                      {r.nb_nouveaux} nouveaux
                      <span className="block">{STATUTS_RECHERCHE[r.statut] ?? r.statut}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <Vide texte="Aucune recherche pour l'instant." />
          )}
        </Panneau>

        <Panneau titre="Derniers appels" lien={{ href: "/appels", label: "Appels du jour" }}>
          {derniersAppels.data?.length ? (
            <ul className="divide-y divide-neutral-200">
              {derniersAppels.data.map((a) => {
                const p = a.prospects as unknown as { nom: string } | null;
                return (
                  <li key={a.id}>
                    <Link
                      href={`/prospects/${a.prospect_id}`}
                      className="flex items-center justify-between gap-4 py-3 hover:opacity-80"
                    >
                      <span>
                        <span className="block text-sm font-medium">{nomPropre(p?.nom) || "Prospect"}</span>
                        <span className="block text-xs text-neutral-500">
                          {dateCourte(a.cree_le)} · {a.auteur_email?.split("@")[0] ?? "—"}
                        </span>
                      </span>
                      <span className="rounded-full border border-neutral-300 px-2.5 py-0.5 text-xs">
                        {STATUTS_PROSPECT[a.resultat] ?? a.resultat}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          ) : (
            <Vide texte="Aucun appel noté pour l'instant. Lance le mode appel pour commencer." />
          )}
        </Panneau>
      </div>
    </>
  );
}

type PropsChiffre = { valeur: number; label: string; href?: string; accent?: string; teinte?: string };

function Chiffre({ valeur, label, href, accent, teinte = "border-neutral-200" }: PropsChiffre) {
  const contenu = (
    <>
      <p className={`text-3xl font-semibold ${accent ?? ""}`}>{valeur}</p>
      <p className="mt-1 text-sm text-neutral-600">{label}</p>
    </>
  );
  const classe = `block rounded-2xl border p-5 ${teinte}`;
  return href ? (
    <Link href={href} className={`${classe} transition hover:brightness-125`}>
      {contenu}
    </Link>
  ) : (
    <div className={classe}>{contenu}</div>
  );
}

function Panneau({ titre, lien, children }: { titre: string; lien: { href: string; label: string }; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-neutral-200 p-5">
      <div className="flex items-center justify-between">
        <h2 className="font-semibold">{titre}</h2>
        <Link href={lien.href} className="text-sm text-neutral-500 hover:text-neutral-900">
          {lien.label}
        </Link>
      </div>
      <div className="mt-2">{children}</div>
    </section>
  );
}

function Vide({ texte }: { texte: string }) {
  return <p className="py-6 text-sm text-neutral-500">{texte}</p>;
}
