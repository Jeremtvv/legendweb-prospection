import { createClient } from "@/lib/supabase/server";

// Une seule source pour les prix : la table des plans, modifiable dans Équipe.
// Les textes (guides, objections, pitch) écrivent {prix:Essentiel} à la place du montant.
export async function lirePrix(): Promise<Map<string, string>> {
  const supabase = await createClient();
  const { data } = await supabase.from("plans").select("nom, prix_mensuel");
  return new Map(
    (data ?? []).map((p) => [String(p.nom).toLowerCase(), Number(p.prix_mensuel).toLocaleString("fr-FR")]),
  );
}

export function avecPrix(texte: string, prix: Map<string, string>) {
  return texte.replace(/\{prix:([^}]+)\}/g, (_, nom: string) => prix.get(nom.toLowerCase()) ?? "(prix sur legendweb.fr)");
}
