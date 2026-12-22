// Lit un montant tapé à la main : « 50 », « 50 € », « 1 200,50 ». Rend null si ce n'est pas un montant,
// pour ne jamais enregistrer 0 à la place d'une case vide ou mal remplie.
export function lireMontant(saisie: unknown): number | null {
  const t = String(saisie ?? "").replace(/[\s€]/g, "").replace(",", ".");
  if (!/^\d{1,6}(\.\d{1,2})?$/.test(t)) return null;
  return Number(t);
}

// Un nombre entier d'au moins 1 (nombre de clients d'un palier).
export function lireEntier(saisie: unknown): number | null {
  const t = String(saisie ?? "").replace(/\s/g, "");
  return /^\d{1,6}$/.test(t) && Number(t) > 0 ? Number(t) : null;
}

// Ce que rend une action : le message affiché dans la petite notification.
export type Retour = { ok: boolean; message: string };

export type SaisiePlan = { nom: string; prix_mensuel: string; commission_premier_mois: string; commission_mensuelle: string };
export type ValeursPlan = { nom: string; prix_mensuel: number; commission_premier_mois: number; commission_mensuelle: number };

export const CASES_PLAN = [
  ["prix_mensuel", "Prix par mois"],
  ["commission_premier_mois", "Commission du 1er mois"],
  ["commission_mensuelle", "Commission des mois suivants"],
] as const;

// Vérifie un plan (dans la page, puis de nouveau sur le serveur). Rend les valeurs, ou ce qui ne va pas.
export function verifierPlan(s: SaisiePlan): { valeurs: ValeursPlan } | { erreur: string } {
  const nom = String(s?.nom ?? "").trim().slice(0, 60);
  if (!nom) return { erreur: "Donne un nom au plan." };
  const valeurs: ValeursPlan = { nom, prix_mensuel: 0, commission_premier_mois: 0, commission_mensuelle: 0 };
  for (const [cle, libelle] of CASES_PLAN) {
    const n = lireMontant(s[cle]);
    if (n === null) return { erreur: `${libelle} : écris un montant, par exemple 50 ou 49,90.` };
    valeurs[cle] = n;
  }
  if (valeurs.prix_mensuel === 0) return { erreur: "Prix par mois : il doit être plus grand que 0." };
  return { valeurs };
}

export function verifierPalier(s: { clients: string; bonus: string }): { valeurs: { clients: number; bonus: number } } | { erreur: string } {
  const clients = lireEntier(s?.clients);
  if (clients === null) return { erreur: "Clients validés : écris un nombre entier, par exemple 10." };
  const bonus = lireMontant(s?.bonus);
  if (!bonus) return { erreur: "Bonus : écris un montant plus grand que 0, par exemple 50." };
  return { valeurs: { clients, bonus } };
}
