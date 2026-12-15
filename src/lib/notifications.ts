import { headers } from "next/headers";
import { after } from "next/server";
import { emailsAutorises } from "@/lib/env";
import { envoyerEmail } from "@/lib/email";

// Prévenir par email, sans jamais ralentir ni bloquer l'action : l'envoi part après la réponse.
// Tant que Brevo n'est pas branché (BREVO_API_KEY, EMAIL_EXPEDITEUR), rien ne part.
async function prevenir(destinataires: string[], sujet: string, texte: string, chemin: string) {
  const h = await headers();
  const lien = `${h.get("x-forwarded-proto") ?? "https"}://${h.get("x-forwarded-host") ?? h.get("host")}${chemin}`;
  after(() =>
    Promise.all(destinataires.map((a) => envoyerEmail({ a, sujet, texte: `${texte}\n\nVoir sur le site : ${lien}\n\nLegend Web` }))),
  );
}

export const prevenirResponsables = (sujet: string, texte: string, chemin: string) =>
  prevenir(emailsAutorises(), sujet, texte, chemin);

export const prevenirAppelant = (email: string, sujet: string, texte: string, chemin: string) =>
  prevenir([email], sujet, texte, chemin);
