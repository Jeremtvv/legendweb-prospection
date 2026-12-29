import { Suspense } from "react";
import { Squelette } from "@/components/squelette";
import { connection } from "next/server";
import { lundiDeParis } from "@/lib/heure";
import { AccueilResponsable } from "@/components/accueil-responsable";
import { AccueilAppelant } from "@/components/accueil-appelant";
import { AccueilStagiaire } from "@/components/accueil-stagiaire";
import { monProfil } from "@/lib/profil";

export default function TableauDeBord() {
  return (
    <div className="flex flex-1 flex-col">
      <main className="page">
        <Suspense fallback={<Squelette className="" />}>
          <Contenu />
        </Suspense>
      </main>
    </div>
  );
}

async function Contenu() {
  await connection();
  const profil = await monProfil();
  if (!profil) return null;
  const date = new Date().toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", timeZone: "Europe/Paris" });
  const props = { profil, lundi: lundiDeParis(), date };
  if (profil.role === "stagiaire") return <AccueilStagiaire {...props} />;
  return profil.role === "admin" ? <AccueilResponsable {...props} /> : <AccueilAppelant {...props} />;
}
