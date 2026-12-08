"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

// Recharge les données de la page à intervalle régulier tant que `actif` est vrai.
export function Rafraichir({ actif, ms = 4000 }: { actif: boolean; ms?: number }) {
  const router = useRouter();
  useEffect(() => {
    if (!actif) return;
    const minuteur = setInterval(() => router.refresh(), ms);
    return () => clearInterval(minuteur);
  }, [actif, ms, router]);
  return null;
}
