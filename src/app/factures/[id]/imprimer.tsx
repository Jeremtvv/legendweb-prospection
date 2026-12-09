"use client";

export function BoutonImprimer() {
  return (
    <button type="button" onClick={() => window.print()} className="rounded-lg px-4 py-2 text-sm" style={{ background: "#111", color: "#fff" }}>
      Imprimer ou enregistrer en PDF
    </button>
  );
}
