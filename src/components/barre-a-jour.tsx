"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { barrePerimee } from "@/lib/pages-publiques";

// Posé dans la barre du haut : si elle ne correspond plus à la page ouverte, on la redemande au serveur
// (une fois par page : c'est lui qui décide du menu affiché).
export function BarreAJour({ membre }: { membre: boolean }) {
  const chemin = usePathname();
  const router = useRouter();
  const perimee = barrePerimee(chemin, membre);
  useEffect(() => {
    if (perimee) router.refresh();
  }, [perimee, chemin, router]);
  return null;
}
