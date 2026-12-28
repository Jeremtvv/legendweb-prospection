import { Suspense } from "react";
import { connection } from "next/server";
import { BarreHaut, Marque } from "@/components/liens-menu";
import { nombreARappeler, nombreNonLus } from "@/lib/messages";
import { monProfil } from "@/lib/profil";
import { nombreCandidatures } from "@/lib/candidatures";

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

// Le rôle (admin ou appelant) décide des liens affichés ; lu à chaque requête.
async function Barre() {
  await connection();
  const profil = await monProfil();
  const admin = profil?.role === "admin";
  const [nonLus, aRappeler, candidatures] = await Promise.all([
    nombreNonLus(),
    nombreARappeler(),
    admin ? nombreCandidatures() : 0,
  ]);
  return (
    <BarreHaut
      admin={admin}
      nonLus={nonLus}
      aRappeler={aRappeler}
      candidatures={candidatures}
      nom={profil?.nom ?? ""}
      email={profil?.email ?? ""}
      detail={admin ? "Responsable" : `Appelant${profil?.zone ? ` · ${profil.zone}` : ""}`}
    />
  );
}
