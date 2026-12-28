"use server";

import { createHash } from "node:crypto";
import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { isAuthRetryableFetchError } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";

// Rien ici ne doit dire si une adresse fait partie de l'équipe : mêmes phrases et mêmes délais pour toutes.
const BASE_EN_VEILLE = "La base de données se réveille. Réessaie dans une ou deux minutes.";
const TROP_D_ESSAIS = "Trop d'essais. Attends un quart d'heure, puis recommence.";
const REFUS =
  "L'adresse et le mot de passe ne vont pas ensemble. Vérifie les deux, ou reçois un lien par email si c'est ta première fois.";

export type EtatConnexion =
  | { statut: "vide" }
  | { statut: "envoye"; email: string }
  | { statut: "erreur"; message: string; email?: string };

type Client = Awaited<ReturnType<typeof createClient>>;

const empreinte = (texte: string) => createHash("sha256").update(texte).digest("hex");

// La base compte les essais du dernier quart d'heure. Si elle ne répond pas, la suite le dira.
async function essaiPermis(supabase: Client, email: string) {
  const h = await headers();
  const ip = (h.get("x-vercel-forwarded-for") ?? h.get("x-forwarded-for") ?? "").split(",")[0].trim();
  const { data, error } = await supabase.rpc("noter_essai", { ip_: empreinte(ip), adresse_: empreinte(`${ip} ${email}`) });
  if (error) console.error("Essais de connexion non comptés :", error.message);
  return data !== false;
}

// Répondre plus vite pour une adresse inconnue suffirait à la reconnaître.
const auMoins = (depuis: number, ms: number) => new Promise((ok) => setTimeout(ok, depuis + ms - Date.now()));

// Connexion habituelle : email et mot de passe. La session dure ensuite des semaines.
export async function seConnecter(_etat: EtatConnexion, formData: FormData): Promise<EtatConnexion> {
  const debut = Date.now();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const motDePasse = String(formData.get("mot_de_passe") ?? "");
  const erreur = (message: string): EtatConnexion => ({ statut: "erreur", email, message });
  if (!email.includes("@") || !motDePasse) return erreur("Saisis ton email et ton mot de passe.");

  const supabase = await createClient();
  if (!(await essaiPermis(supabase, email))) return erreur(TROP_D_ESSAIS);
  const { error } = await supabase.auth.signInWithPassword({ email, password: motDePasse });
  if (error) {
    if (isAuthRetryableFetchError(error)) return erreur(BASE_EN_VEILLE);
    if (error.code === "over_request_rate_limit") return erreur(TROP_D_ESSAIS);
    if (error.code !== "invalid_credentials") console.error("Connexion refusée :", error.code, error.message);
    await auMoins(debut, 1500);
    return erreur(REFUS);
  }
  // Bon mot de passe, mais accès coupé, ou adresse jamais confirmée par le lien reçu par email.
  const { data: membre, error: panne } = await supabase.rpc("est_membre");
  if (membre !== true) {
    await supabase.auth.signOut({ scope: "local" });
    if (panne) return erreur(BASE_EN_VEILLE);
    await auMoins(debut, 1500);
    return erreur(REFUS);
  }
  // La barre du haut (dans le layout racine) passe au menu de l'outil.
  revalidatePath("/", "layout");
  redirect("/tableau-de-bord");
}

// Première connexion ou mot de passe oublié : un seul email, qui mène à la page
// où l'on choisit son mot de passe. Supabase refuse de créer un compte hors de l'équipe
// (fonction hook_creation_compte) ; la réponse affichée, elle, est toujours la même.
export async function envoyerLien(_etat: EtatConnexion, formData: FormData): Promise<EtatConnexion> {
  const debut = Date.now();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  if (!email.includes("@")) return { statut: "erreur", message: "Saisis une adresse email valide." };

  const h = await headers();
  const origine =
    h.get("origin") ??
    `${h.get("x-forwarded-proto") ?? "https"}://${h.get("x-forwarded-host") ?? h.get("host")}`;

  const supabase = await createClient();
  if (!(await essaiPermis(supabase, email))) return { statut: "erreur", message: TROP_D_ESSAIS };
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: { emailRedirectTo: `${origine}/auth/callback?suite=mot-de-passe` },
  });
  if (error) {
    if (isAuthRetryableFetchError(error)) return { statut: "erreur", message: BASE_EN_VEILLE };
    // Visible seulement dans les journaux de Vercel (limite d'envoi atteinte, adresse hors de l'équipe…).
    console.error("Lien de connexion non envoyé :", error.code, error.message);
  }
  await auMoins(debut, 3000);
  return { statut: "envoye", email };
}
