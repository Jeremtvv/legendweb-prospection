import { Suspense } from "react";
import { connection } from "next/server";
import { BarreHaut, Marque } from "@/components/liens-menu";
import { nombreARappeler, nombreNonLus } from "@/lib/messages";
import { monProfil } from "@/lib/profil";
import { nombreCandidatures } from "@/lib/candidatures";

// La barre de navigation du haut, avec les catégories en menus déroulants.
export function Entete() {
  return (
    <header className="sticky top-0 z-30 border-b border-neutral-200 bg-[var(--background)]/90 backdrop-blur">
      <Suspense
        fallback={
          <div className="mx-auto flex h-20 w-full max-w-7xl items-center px-4 md:px-8">
            <Marque />
          </div>
        }
      >
        <Barre />
      </Suspense>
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
      email={profil?.email ?? ""}
      detail={admin ? "Responsable" : `Appelant${profil?.zone ? ` · ${profil.zone}` : ""}`}
    />
  );
}
