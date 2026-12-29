import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { Avis } from "@/components/avis";
import { Icone } from "@/components/icones";
import { Squelette } from "@/components/squelette";
import { TexteLiens } from "@/components/texte-liens";
import { jourDeParis, jourParle } from "@/lib/heure";
import { chargerMissions, echeance, type Mission } from "@/lib/missions";
import { monProfil } from "@/lib/profil";
import { createClient } from "@/lib/supabase/server";
import { FormulaireMission, LigneResponsable, RendreMission, RouvrirMission } from "./formulaires";

export default function MissionsPage() {
  return (
    <div className="flex flex-1 flex-col">
      <main className="page">
        <Suspense fallback={<Squelette className="" />}>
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
  if (!profil) return null;
  // Un appelant est indépendant : on ne lui donne pas de missions.
  if (profil.role === "appelant") redirect("/tableau-de-bord");
  if (profil.role === "admin") return <VueResponsable />;
  return <VueStagiaire fini={!!profil.fin_contrat && profil.fin_contrat < jourDeParis()} />;
}

const s = (n: number) => (n > 1 ? "s" : "");

function Detail({ m }: { m: Mission }) {
  const e = m.faite_le ? null : echeance(m.pour_le);
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <h3 className="min-w-0 text-xl leading-snug font-semibold break-words">{m.titre}</h3>
        {e && <span className={`pastille ${e.retard ? "pastille-ambre" : ""}`}>{e.texte}</span>}
        {m.faite_le && <span className="pastille">Faite {jourParle(m.faite_le)}</span>}
      </div>
      {m.consigne && <TexteLiens texte={m.consigne} className="text-[17px] leading-normal text-doux" />}
      {m.retour && (
        <div className="rounded-[18px] bg-actif px-4 py-3">
          <TexteLiens texte={m.retour} className="text-base leading-normal" />
        </div>
      )}
    </div>
  );
}

async function VueStagiaire({ fini }: { fini: boolean }) {
  const { aFaire, faites, erreur } = await chargerMissions();
  if (erreur) return <p className="rounded-[20px] bg-danger-fond px-5 py-4 text-danger">Lecture impossible : {erreur}</p>;
  return (
    <>
      <h1>{aFaire.length === 0 ? "Aucune mission en attente" : `${aFaire.length} mission${s(aFaire.length)} à faire`}</h1>
      {aFaire.length === 0 && (
        <p className="text-lg text-doux">
          Jerem et Kylian t&apos;en donneront ici.{" "}
          {!fini && (
            <>
              En attendant, tu peux{" "}
              <Link href="/appels/mode" className="underline">
                appeler quelques entreprises
              </Link>
              .
            </>
          )}
        </p>
      )}
      <ul className="flex flex-col gap-4">
        {aFaire.map((m) => (
          <li key={m.id} className="carte flex flex-col gap-5">
            <Detail m={m} />
            {!fini && <RendreMission id={m.id} retour={m.retour ?? ""} />}
          </li>
        ))}
      </ul>
      <p className="text-base text-doux">
        Une question sur une mission ?{" "}
        <Link href="/messages" className="underline">
          Écris à Jerem ou Kylian
        </Link>
        .
      </p>
      <Faites missions={faites}>{(m) => !fini && <RouvrirMission id={m.id} />}</Faites>
    </>
  );
}

function Faites({ missions, children }: { missions: Mission[]; children: (m: Mission) => React.ReactNode }) {
  if (!missions.length) return null;
  return (
    <details>
      <summary className="bouton-lien list-none">
        {missions.length} mission{s(missions.length)} terminée{s(missions.length)}
        <Icone nom="bas" taille={20} />
      </summary>
      <ul className="mt-3 flex flex-col gap-3">
        {missions.map((m) => (
          <li key={m.id} className="carte flex flex-col gap-3">
            <Detail m={m} />
            {children(m)}
          </li>
        ))}
      </ul>
    </details>
  );
}

async function VueResponsable() {
  const supabase = await createClient();
  const [{ data: equipe }, { aFaire, faites, erreur }] = await Promise.all([
    supabase.from("equipe").select("email, nom, actif").eq("role", "stagiaire").order("nom"),
    chargerMissions(),
  ]);
  if (erreur) return <p className="rounded-[20px] bg-danger-fond px-5 py-4 text-danger">Lecture impossible : {erreur}</p>;
  const stagiaires = (equipe ?? []).filter((m) => m.actif).map((m) => ({ email: m.email as string, nom: (m.nom as string) || m.email }));
  if (!stagiaires.length) {
    return (
      <section className="carte-verte">
        <h1>Pas encore de stagiaire</h1>
        <p className="max-w-[640px] text-xl leading-snug text-encre-douce">
          Ajoute la personne dans Équipe avec le rôle « Stagiaire ». Tu pourras ensuite lui donner ses missions ici.
        </p>
        <Link href="/equipe" className="bouton bouton-grand self-start">
          Ouvrir Équipe
          <Icone nom="droite" />
        </Link>
      </section>
    );
  }
  const saisie = (m: Mission) => ({ id: m.id, pour: m.pour_email, titre: m.titre, consigne: m.consigne ?? "", pour_le: m.pour_le ?? "" });
  return (
    <>
      <h1>Missions des stagiaires</h1>
      <section className="carte-verte">
        <h2>Donner une mission{stagiaires.length === 1 && ` à ${stagiaires[0].nom}`}</h2>
        <FormulaireMission stagiaires={stagiaires} />
      </section>
      {stagiaires.map((p) => {
        const sesMissions = aFaire.filter((m) => m.pour_email === p.email);
        return (
          <section key={p.email} className="flex flex-col gap-4">
            <h2>
              {p.nom} : {sesMissions.length === 0 ? "rien à faire" : `${sesMissions.length} à faire`}
            </h2>
            <ul className="flex flex-col gap-3">
              {sesMissions.map((m) => (
                <li key={m.id} className="carte flex flex-col gap-3">
                  <LigneResponsable mission={saisie(m)} stagiaires={stagiaires}>
                    <Detail m={m} />
                  </LigneResponsable>
                </li>
              ))}
            </ul>
            <Faites missions={faites.filter((m) => m.pour_email === p.email)}>
              {(m) => (
                <LigneResponsable mission={saisie(m)} stagiaires={stagiaires}>
                  {null}
                </LigneResponsable>
              )}
            </Faites>
          </section>
        );
      })}
    </>
  );
}
