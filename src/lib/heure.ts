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

