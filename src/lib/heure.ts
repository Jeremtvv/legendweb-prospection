// Le jour à Paris, au format AAAA-MM-JJ (le serveur, lui, est à l'heure UTC).
export const jourDeParis = (d = new Date()) => d.toLocaleDateString("fr-CA", { timeZone: "Europe/Paris" });

// Le lundi de cette semaine à minuit, heure de Paris.
export function lundiDeParis(maintenant = new Date()): string {
  const d = new Date(`${jourDeParis(maintenant)}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return heureDeParis(`${d.toISOString().slice(0, 10)}T00:00`)!;
}

// Aujourd'hui plus N mois ; le 31 devient le dernier jour quand le mois est plus court.
export function dansDesMois(mois: number, maintenant = new Date()): string {
  const [a, m, j] = jourDeParis(maintenant).split("-").map(Number);
  const dernier = new Date(Date.UTC(a, m + mois, 0)).getUTCDate();
  return new Date(Date.UTC(a, m - 1 + mois, Math.min(j, dernier))).toISOString().slice(0, 10);
}

// « 2026-12-10T14:30 » saisi à l'heure de Paris → instant UTC.
export function heureDeParis(valeur: string): string | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(valeur);
  if (!m) return null;
  const [a, mo, j, h, mi] = m.slice(1).map(Number);
  const supposeUtc = Date.UTC(a, mo - 1, j, h, mi);
  const vuAParis = new Date(new Date(supposeUtc).toLocaleString("en-US", { timeZone: "Europe/Paris" }));
  const vuEnUtc = new Date(new Date(supposeUtc).toLocaleString("en-US", { timeZone: "UTC" }));
  return new Date(supposeUtc - (vuAParis.getTime() - vuEnUtc.getTime())).toISOString();
}

