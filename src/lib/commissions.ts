// Calcul des commissions des appelants (apporteurs d'affaires).
// 1er mois : acquis 14 jours après la signature (délai de rétractation).
// Ensuite : la commission mensuelle à chaque date anniversaire, tant que le client est abonné. Elle est due
// 12 mois par client, même si le contrat de l'appelant s'arrête ; au-delà, seulement s'il travaille encore avec nous.

export type Plan = {
  id: string;
  nom: string;
  prix_mensuel: number;
  commission_premier_mois: number;
  commission_mensuelle: number;
  actif: boolean;
  ordre: number;
};

export type Contrat = {
  id: string;
  prospect_id: string;
  appelant_email: string;
  plan_nom: string;
  commission_premier_mois: number;
  commission_mensuelle: number;
  signe_le: string; // AAAA-MM-JJ
  resilie_le: string | null;
  par_stagiaire?: boolean; // trouvé pendant un stage : aucune commission, et ne compte pas pour les bonus
  fin_appelant?: string | null; // fin du contrat de l'appelant, s'il y en a une
  prospects?: { nom: string } | null;
};

export type Versement = { id: string; appelant_email: string; montant: number; verse_le: string; note: string | null };

export const RETRACTATION_JOURS = 14;
export const MOIS_GARANTIS = 12;

// Les contrats d'un appelant, avec la date de fin du sien (elle compte après les 12 mois garantis).
export const avecFin = (contrats: Contrat[] | null, fin: string | null | undefined) =>
  (contrats ?? []).map((c) => ({ ...c, fin_appelant: fin ?? null }));

function jour(iso: string) {
  const [a, m, j] = iso.slice(0, 10).split("-").map(Number);
  return new Date(Date.UTC(a, m - 1, j));
}

function plusMois(d: Date, n: number) {
  const r = new Date(d);
  const j = r.getUTCDate();
  r.setUTCDate(1);
  r.setUTCMonth(r.getUTCMonth() + n);
  const fin = new Date(Date.UTC(r.getUTCFullYear(), r.getUTCMonth() + 1, 0)).getUTCDate();
  r.setUTCDate(Math.min(j, fin));
  return r;
}

export type Ligne = { date: Date; libelle: string; montant: number };

// Les commissions déjà acquises d'un contrat, et celle qui vient ensuite (s'il y en a une).
export function lignesContrat(c: Contrat, aujourdhui = new Date()) {
  const signe = jour(c.signe_le);
  const fin = c.resilie_le ? jour(c.resilie_le) : null;
  const depart = c.fin_appelant ? jour(c.fin_appelant) : null;
  const acquises: Ligne[] = [];
  let prochaine: Ligne | null = null;

  const finRetractation = new Date(signe.getTime() + RETRACTATION_JOURS * 86_400_000);
  // Résilié pendant le délai de rétractation : rien n'est dû.
  if (fin && fin < finRetractation) return { acquises, prochaine, retracte: true };

  const premier = { date: finRetractation, libelle: "1er mois", montant: Number(c.commission_premier_mois) };
  if (finRetractation <= aujourdhui) acquises.push(premier);
  else prochaine = premier;

  for (let k = 1; k < 600 && !prochaine; k++) {
    const d = plusMois(signe, k);
    if (fin && d >= fin) break;
    if (k >= MOIS_GARANTIS && depart && d > depart) break;
    const l = { date: d, libelle: `Mois ${k + 1}`, montant: Number(c.commission_mensuelle) };
    if (d <= aujourdhui) acquises.push(l);
    else prochaine = l;
  }
  return { acquises, prochaine, retracte: false };
}

export type Bonus = { id?: string; clients: number; montant: number; obtenu_le: string };
export type Palier = { id: string; clients: number; bonus: number };

// Clients « validés » : signés, et passés les 14 jours de rétractation sans résiliation.
export function clientsValides(contrats: Contrat[], aujourdhui = new Date()) {
  return contrats.filter((c) => {
    const fin = new Date(jour(c.signe_le).getTime() + RETRACTATION_JOURS * 86_400_000);
    return !c.par_stagiaire && fin <= aujourdhui && !(c.resilie_le && jour(c.resilie_le) < fin);
  }).length;
}

// Le prochain palier à atteindre, et combien de clients il manque.
export function prochainPalier(valides: number, paliers: Pick<Palier, "clients" | "bonus">[]) {
  const p = [...paliers].sort((a, b) => a.clients - b.clients).find((x) => x.clients > valides);
  return p ? { ...p, manque: p.clients - valides } : null;
}

export function bilan(contrats: Contrat[], versements: Versement[], aujourdhui = new Date(), bonus: Bonus[] = []) {
  let acquis = 0;
  let enAttente = 0;
  for (const c of contrats) {
    const { acquises, prochaine } = lignesContrat(c, aujourdhui);
    acquis += acquises.reduce((s, l) => s + l.montant, 0);
    if (prochaine && prochaine.libelle === "1er mois") enAttente += prochaine.montant;
  }
  const totalBonus = bonus.reduce((s, x) => s + Number(x.montant), 0);
  acquis += totalBonus;
  const verse = versements.reduce((s, v) => s + Number(v.montant), 0);
  const actifs = contrats.filter((c) => !c.resilie_le).length;
  return { acquis, verse, reste: acquis - verse, enAttente, actifs, totalBonus };
}

export function eur(n: number) {
  return n.toLocaleString("fr-FR", { style: "currency", currency: "EUR", maximumFractionDigits: 2 });
}

// À l'écran : « 150 € » plutôt que « 150,00 € ». Les factures gardent les centimes (eur).
export const eurCourt = (n: number) => eur(n).replace(/,00(?=\D*$)/, "");

export function dateFr(d: Date | string) {
  const x = typeof d === "string" ? jour(d) : d;
  return x.toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "UTC" });
}

export type Demande = {
  id: string;
  appelant_email: string;
  montant: number;
  numero: string;
  statut: "en_attente" | "payee" | "annulee";
  cree_le: string;
  traitee_le: string | null;
  facture: Facture;
};

export type Facture = {
  numero: string;
  date: string;
  emetteur: { nom: string; siret: string; adresse: string; email: string; iban: string };
  client: string;
  client_adresse?: string;
  client_siren?: string;
  // Ce que chaque client a rapporté jusqu'à la date de la facture.
  detail?: { client: string; plan: string; acquis: number }[];
  bonus?: number;
  libelle: string;
  montant: number;
};

// La cagnotte : commissions acquises, moins ce qui est déjà versé ou déjà demandé.
export function cagnotte(
  contrats: Contrat[],
  versements: Versement[],
  demandes: Pick<Demande, "montant" | "statut">[],
  bonus: Bonus[] = [],
) {
  const b = bilan(contrats, versements, new Date(), bonus);
  const demande = demandes.filter((d) => d.statut === "en_attente").reduce((s, d) => s + Number(d.montant), 0);
  return { ...b, demande, disponible: Math.max(0, Math.round((b.reste - demande) * 100) / 100) };
}

export const STATUTS_DEMANDE: Record<Demande["statut"], string> = {
  en_attente: "En attente du virement",
  payee: "Virement fait",
  annulee: "Annulée",
};
