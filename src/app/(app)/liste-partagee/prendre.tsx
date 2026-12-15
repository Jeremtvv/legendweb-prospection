"use client";

import { useActionState } from "react";
import { prendre } from "./actions";

// Entoure le tableau « À prendre » : chaque ligne a son bouton (name="id"), et le message reste affiché
// même quand la ligne a disparu.
export function FormulairePrendre({ children }: { children: React.ReactNode }) {
  const [message, action, enCours] = useActionState(prendre, null);
  return (
    <form action={action}>
      {message && (
        <p role="status" className="mt-3 rounded-lg bg-neutral-100 px-4 py-3 text-sm">
          {message}
        </p>
      )}
      <fieldset disabled={enCours} className={enCours ? "opacity-60" : ""}>
        {children}
      </fieldset>
    </form>
  );
}
