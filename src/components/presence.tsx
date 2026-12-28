"use client";

import { useEffect } from "react";

const CHAQUE = 60_000;
const ABSENT = 10 * 60_000;
const GESTES = ["pointerdown", "pointermove", "keydown", "scroll"] as const;

// Dit chaque minute que la personne se sert de l'outil. Rien ne part si l'onglet est caché
// ou si personne n'a touché à la page depuis dix minutes : un onglet oublié ne compte pas.
export function Presence() {
  useEffect(() => {
    let geste = Date.now();
    const bouge = () => {
      geste = Date.now();
    };
    const signaler = () => {
      if (Date.now() - geste > ABSENT) return;
      fetch("/api/presence", { method: "POST", keepalive: true, redirect: "manual" }).catch(() => {});
    };
    const minuteur = setInterval(() => {
      if (document.visibilityState === "visible") signaler();
    }, CHAQUE);
    // Au retour sur l'onglet, et au moment où on le quitte pour noter l'heure juste.
    const change = () => {
      if (document.visibilityState === "visible") bouge();
      signaler();
    };
    if (document.visibilityState === "visible") signaler();
    document.addEventListener("visibilitychange", change);
    GESTES.forEach((g) => window.addEventListener(g, bouge, { passive: true, capture: true }));
    return () => {
      clearInterval(minuteur);
      document.removeEventListener("visibilitychange", change);
      GESTES.forEach((g) => window.removeEventListener(g, bouge, { capture: true }));
    };
  }, []);
  return null;
}
