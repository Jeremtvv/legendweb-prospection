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


const jourSemaine = new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", timeZone: "Europe/Paris" });
const jourMois = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", timeZone: "Europe/Paris" });
const jourAnnee = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Paris" });

// Un jour comme on le dit : « aujourd'hui », « demain », « mercredi 30 », « 12 février ».
export function jourParle(iso: string | Date, maintenant = new Date()): string {
  const d = new Date(iso);
  const ecart = Math.round((Date.parse(jourDeParis(d)) - Date.parse(jourDeParis(maintenant))) / 86_400_000);
  if (ecart === 0) return "aujourd'hui";
  if (ecart === 1) return "demain";
  if (ecart === -1) return "hier";
  if (ecart > 1 && ecart < 7) return jourSemaine.format(d);
  return jourDeParis(d).slice(0, 4) === jourDeParis(maintenant).slice(0, 4) || Math.abs(ecart) < 180 ? jourMois.format(d) : jourAnnee.format(d);
}

// L'heure comme on la dit : « 10 h », « 14 h 30 ».
export function heureParlee(iso: string | Date): string {
  const [h, m] = new Date(iso).toLocaleTimeString("fr-FR", { timeZone: "Europe/Paris", hour: "2-digit", minute: "2-digit" }).split(":");
  return `${Number(h)} h${m === "00" ? "" : ` ${m}`}`;
}

export const momentParle = (iso: string | Date, maintenant = new Date()) => `${jourParle(iso, maintenant)} à ${heureParlee(iso)}`;
