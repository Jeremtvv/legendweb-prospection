// Le CV joint à une candidature : un PDF, dans l'espace privé « cv » de Supabase.
export const ESPACE_CV = "cv";
// Vercel refuse les envois de plus de 4,5 Mo : 4 Mo laissent la place au reste du formulaire.
export const TAILLE_MAX_CV = 4 * 1024 * 1024;

export const CV_MANQUANT = "Ajoute ton CV en PDF.";
export const CV_PAS_PDF = "Ton CV doit être un fichier PDF. Depuis Word ou Google Docs, choisis « Enregistrer ou télécharger en PDF ».";
export const CV_TROP_LOURD = "Ton CV est trop lourd : 4 Mo au maximum.";

// Un vrai PDF commence par « %PDF- » (parfois après quelques octets), quel que soit son nom.
export async function estUnPdf(fichier: Blob) {
  const debut = await fichier.slice(0, 1024).text();
  return debut.includes("%PDF-");
}

export async function erreurCv(fichier: unknown): Promise<string | null> {
  if (!(fichier instanceof Blob) || fichier.size === 0) return CV_MANQUANT;
  if (fichier.size > TAILLE_MAX_CV) return CV_TROP_LOURD;
  return (await estUnPdf(fichier)) ? null : CV_PAS_PDF;
}
