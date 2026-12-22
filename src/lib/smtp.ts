// Envoi des emails de prospection par la boîte Legend Web chez OVH (SMTP).
// Il faut SMTP_UTILISATEUR (l'adresse complète) et SMTP_MOT_DE_PASSE côté serveur. Facultatif :
// SMTP_NOM (le nom affiché), SMTP_SERVEUR et SMTP_PORT.
// Pas Brevo ici : ses règles interdisent d'écrire à des gens qui n'ont pas donné leur accord.
import nodemailer from "nodemailer";

function reglages() {
  const utilisateur = process.env.SMTP_UTILISATEUR?.trim();
  const motDePasse = process.env.SMTP_MOT_DE_PASSE;
  if (!utilisateur || !motDePasse) return null;
  return {
    utilisateur,
    motDePasse,
    nom: process.env.SMTP_NOM?.trim() || "Kylian - Legend Web",
    serveur: process.env.SMTP_SERVEUR?.trim() || "ssl0.ovh.net",
    port: Number(process.env.SMTP_PORT) || 465,
  };
}

// L'adresse d'envoi, ou null si la boîte n'est pas encore branchée.
export const boiteEnvoi = () => reglages()?.utilisateur ?? null;

// « parti » : accepté par OVH. « refuse » : sûr que rien n'est parti. « incertain » : coupé en route,
// l'email est peut-être parti, il ne faut pas le renvoyer sans vérifier.
export type ResultatEnvoi = { etat: "parti" } | { etat: "refuse" | "incertain"; raison: string };

// Des refus nets du serveur : rien n'est parti. Tout le reste, une fois l'envoi commencé, est « incertain »
// (nodemailer annonce la même erreur « CONN » que la coupure arrive avant ou après le message).
const REFUS_NETS = ["EAUTH", "EENVELOPE", "EMESSAGE"];

export async function envoyerParLaBoite(m: { a: string; sujet: string; texte: string }): Promise<ResultatEnvoi> {
  const r = reglages();
  if (!r) return { etat: "refuse", raison: "La boîte n'est pas encore branchée." };
  const transport = nodemailer.createTransport({
    host: r.serveur,
    port: r.port,
    secure: r.port === 465,
    requireTLS: r.port !== 465, // jamais de mot de passe en clair
    auth: { user: r.utilisateur, pass: r.motDePasse },
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 20_000,
  });
  let commence = false;
  try {
    // La connexion et le mot de passe d'abord : si ça bloque ici, on est sûr que rien n'est parti.
    await transport.verify();
    commence = true;
    await transport.sendMail({
      from: { name: r.nom, address: r.utilisateur },
      to: { name: "", address: m.a },
      subject: m.sujet,
      text: m.texte,
    });
    return { etat: "parti" };
  } catch (e) {
    const erreur = e as { code?: string; command?: string; responseCode?: number; message?: string };
    console.error("SMTP : envoi impossible", erreur.code, erreur.command, erreur.responseCode, erreur.message);
    const sur = !commence || (!!erreur.responseCode && REFUS_NETS.includes(erreur.code ?? ""));
    const raison =
      erreur.code === "EAUTH"
        ? "OVH refuse le mot de passe ou l'adresse de la boîte."
        : erreur.responseCode
          ? `OVH a refusé l'email (code ${erreur.responseCode}).`
          : sur
            ? "Le serveur d'OVH ne répond pas."
            : "La connexion a coupé pendant l'envoi.";
    return { etat: sur ? "refuse" : "incertain", raison };
  } finally {
    transport.close();
  }
}
