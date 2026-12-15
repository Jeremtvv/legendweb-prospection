// Créneaux d'appel autorisés (règle du plan) : du lundi au vendredi, 10 h-13 h et 14 h-20 h, heure de
// Paris, jamais un jour férié.

const PLAGES: [number, number][] = [
  [10 * 60, 13 * 60],
  [14 * 60, 20 * 60],
];

type Moment = { annee: number; mois: number; jour: number; semaine: number; minutes: number };

const FORMAT = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Europe/Paris",
  year: "numeric",
  month: "numeric",
  day: "numeric",
  weekday: "short",
  hour: "numeric",
  minute: "numeric",
  hourCycle: "h23",
});
const JOURS: Record<string, number> = { Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 0 };

function aParis(d: Date): Moment {
  const p = Object.fromEntries(FORMAT.formatToParts(d).map((x) => [x.type, x.value]));
  return {
    annee: Number(p.year),
    mois: Number(p.month),
    jour: Number(p.day),
    semaine: JOURS[p.weekday],
    minutes: Number(p.hour) * 60 + Number(p.minute),
  };
}

// Dimanche de Pâques (algorithme de Meeus), en [mois, jour].
function paques(annee: number): [number, number] {
  const a = annee % 19;
  const b = Math.floor(annee / 100);
  const c = annee % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const mois = Math.floor((h + l - 7 * m + 114) / 31);
  const jour = ((h + l - 7 * m + 114) % 31) + 1;
  return [mois, jour];
}

// Jours fériés nationaux, au format « mois-jour ».
export function joursFeries(annee: number): Set<string> {
  const [pm, pj] = paques(annee);
  const decale = (jours: number) => {
    const d = new Date(Date.UTC(annee, pm - 1, pj + jours));
    return `${d.getUTCMonth() + 1}-${d.getUTCDate()}`;
  };
  return new Set([
    "1-1", "5-1", "5-8", "7-14", "8-15", "11-1", "11-11", "12-25",
    decale(1), // lundi de Pâques
    decale(39), // Ascension
    decale(50), // lundi de Pentecôte
  ]);
}

function jourOuvre(m: Moment) {
  return m.semaine >= 1 && m.semaine <= 5 && !joursFeries(m.annee).has(`${m.mois}-${m.jour}`);
}

export function creneauOuvert(d: Date = new Date()) {
  const m = aParis(d);
  return jourOuvre(m) && PLAGES.some(([debut, fin]) => m.minutes >= debut && m.minutes < fin);
}

// Prochain moment où l'on peut appeler (par pas de 5 minutes, sur 15 jours au plus).
export function prochainCreneau(d: Date = new Date()): Date | null {
  const t = new Date(Math.ceil(d.getTime() / 300_000) * 300_000);
  for (let i = 0; i < 15 * 24 * 12; i++) {
    if (creneauOuvert(t)) return t;
    t.setTime(t.getTime() + 300_000);
  }
  return null;
}

export function libelleMoment(d: Date) {
  return new Intl.DateTimeFormat("fr-FR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    hour: "numeric",
    minute: "2-digit",
    timeZone: "Europe/Paris",
  }).format(d);
}

// Le n-ième jour ouvré après aujourd'hui, à l'heure donnée, pour un champ « datetime-local »
// (heure de Paris) : « 2026-12-17T10:00 ».
export function jourOuvreDans(n: number, heure = "10:00", depuis = new Date()) {
  const t = new Date(depuis);
  let reste = n;
  while (reste > 0) {
    t.setTime(t.getTime() + 86_400_000);
    if (jourOuvre(aParis(t))) reste--;
  }
  const m = aParis(t);
  return `${m.annee}-${String(m.mois).padStart(2, "0")}-${String(m.jour).padStart(2, "0")}T${heure}`;
}
