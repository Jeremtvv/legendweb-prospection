// Envoi d'un email par l'API de Brevo (déjà utilisé comme SMTP pour les emails de connexion).
// Il faut BREVO_API_KEY et EMAIL_EXPEDITEUR (une adresse validée dans Brevo) côté serveur.

export function emailBranche() {
  return !!(process.env.BREVO_API_KEY?.trim() && process.env.EMAIL_EXPEDITEUR?.trim());
}

export async function envoyerEmail(m: { a: string; nom?: string; sujet: string; texte: string }): Promise<boolean> {
  const cle = process.env.BREVO_API_KEY?.trim();
  const expediteur = process.env.EMAIL_EXPEDITEUR?.trim();
  if (!cle || !expediteur) return false;
  try {
    const r = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: { "api-key": cle, "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify({
        sender: { name: process.env.EMAIL_EXPEDITEUR_NOM?.trim() || "Legend Web", email: expediteur },
        to: [{ email: m.a, ...(m.nom ? { name: m.nom } : {}) }],
        subject: m.sujet,
        textContent: m.texte,
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!r.ok) console.error("Brevo : envoi refusé", r.status, await r.text().catch(() => ""));
    return r.ok;
  } catch (e) {
    console.error("Brevo : injoignable", e);
    return false;
  }
}
