// Dossier préparé pour les responsables avant l'appel (donnees.dossier) : le site a été lu page par page.
export type Dossier = {
  resume: string;
  fait: string[];
  a_ameliorer: { probleme: string; changement: string; url?: string }[];
  avis?: { note: number; nombre: number | null; source: string; url: string; date: string; themes?: string } | null;
  verifie_le: string;
};
