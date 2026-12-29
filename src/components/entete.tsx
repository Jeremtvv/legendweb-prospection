import { Suspense } from "react";
import { connection } from "next/server";
import { BarreHaut, Marque } from "@/components/liens-menu";
import { nombreARappeler, nombreNonLus } from "@/lib/messages";
import { monProfil } from "@/lib/profil";
import { nombreCandidatures } from "@/lib/candidatures";
import { MENUS } from "@/lib/menu";
import { nombreMissions } from "@/lib/missions";

// Le menu de l'outil : en haut sur ordinateur, en bas de l'écran sur téléphone et tablette.
export function Entete() {
  return (
    <Suspense fallback={<EnteteVide />}>
      <Barre />
    </Suspense>
  );
}

// Pendant le chargement : le logo seul, à la même place.
export function EnteteVide() {
  return (
    <header className="sticky top-0 z-30 bg-fond print:hidden">
      <div className="mx-auto flex min-h-20 w-full max-w-[1312px] items-center px-[clamp(16px,4vw,32px)] py-4">
        <Marque />
      </div>
    </header>
  );
}

// Le rôle (responsable, appelant ou stagiaire) décide des liens affichés ; lu à chaque requête.
async function Barre() {
  await connection();
  const profil = await monProfil();
  const role = profil?.role ?? "appelant";
  const [nonLus, aRappeler, candidatures, missions] = await Promise.all([
    nombreNonLus(),
    nombreARappeler(),
    role === "admin" ? nombreCandidatures() : 0,
    role === "stagiaire" ? nombreMissions() : 0,
  ]);
  return (
    <BarreHaut
      role={role}
      nonLus={nonLus}
      aRappeler={aRappeler}
      candidatures={candidatures}
      missions={missions}
      nom={profil?.nom ?? ""}
      email={profil?.email ?? ""}
      detail={`${MENUS[role].titre}${role !== "admin" && profil?.zone ? ` · ${profil.zone}` : ""}`}
    />
  );
}
