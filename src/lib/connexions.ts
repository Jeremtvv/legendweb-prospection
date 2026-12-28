// Les connexions de l'équipe (page Équipe → Connexions). Sans import : ces calculs sont testés seuls.

export type Connexion = { debut: string; vu_le: string };

// Le site donne signe chaque minute : au-delà de trois minutes de silence, la personne n'est plus là.
export const enLigne = (c: Connexion | undefined, maintenant = Date.now()) =>
  !!c && maintenant - Date.parse(c.vu_le) < 3 * 60_000;

// Les minutes d'une connexion, en ne comptant que ce qui suit « depuis » (minuit, ou lundi).
export function minutes(c: Connexion, depuis = 0) {
  return Math.max(0, Math.floor((Date.parse(c.vu_le) - Math.max(Date.parse(c.debut), depuis)) / 60_000));
}

export const totalMinutes = (cs: Connexion[], depuis: string) => cs.reduce((s, c) => s + minutes(c, Date.parse(depuis)), 0);

// « 34 min », « 5 h 14 », « 2 h ».
export function dureeParlee(m: number) {
  if (m < 60) return `${m} min`;
  const reste = m % 60;
  return `${Math.floor(m / 60)} h${reste ? ` ${String(reste).padStart(2, "0")}` : ""}`;
}

const ACTIONS: Record<string, string> = {
  // Ces deux-là ne sont pas dans le journal de la base : elles servent aux messages Discord.
  connexion: "Connexion à l'outil",
  candidature: "Nouvelle candidature",
  recherche_lancee: "Recherche lancée",
  prospect_transmis: "Prospect transmis",
  contrat_signe: "Contrat signé",
  contrat_resilie: "Contrat résilié",
  virement_confirme: "Virement confirmé",
  versement_demande: "Versement demandé",
  iban_modifie: "IBAN enregistré ou changé",
  membre_ajoute: "Personne ajoutée",
  acces_coupe: "Accès coupé",
  acces_rendu: "Accès rendu",
  role_modifie: "Rôle changé",
  fin_contrat: "Fin de contrat changée",
  tarif_modifie: "Plan ajouté ou modifié",
  tarif_supprime: "Plan supprimé",
  bonus_modifie: "Bonus ajouté ou modifié",
  bonus_supprime: "Bonus supprimé",
  email_envoye: "Email envoyé",
  export_clients: "Fichier clients téléchargé",
};
export const libelleAction = (code: string) => ACTIONS[code] ?? code;
