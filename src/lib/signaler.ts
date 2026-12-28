import { headers } from "next/headers";
import { after } from "next/server";
import { eurCourt } from "@/lib/commissions";
import { libelleAction } from "@/lib/connexions";
import { type Chiffres, debutBilan, discordBranche, envois, envoyerDiscord, texteBilan } from "@/lib/discord";
import { heureDeParis, jourDeParis } from "@/lib/heure";
import { monProfil } from "@/lib/profil";
import { createClient } from "@/lib/supabase/server";

type Client = Awaited<ReturnType<typeof createClient>>;
type Details = {
  cible?: string | null;
  membre?: string | null; // l'email d'un membre de l'équipe : c'est son nom qui sera écrit
  montant?: number | null;
  chemin?: string; // la page du site à ouvrir
};

// Tout se passe après la réponse, et rien ne remonte : Discord ne ralentit ni ne bloque jamais une action.
function apresLaReponse(quoi: () => Promise<unknown>) {
  if (!discordBranche()) return;
  after(async () => {
    try {
      await quoi();
    } catch (e) {
      console.error("Discord : signalement impossible", (e as Error).name);
    }
  });
}

// Un membre sans nom n'est pas nommé : son email n'a rien à faire sur Discord.
const nomSeul = (nom: string | null | undefined, sinon: string) => (nom?.trim() && !nom.includes("@") ? nom : sinon);

// Dit sur Discord ce qui vient d'être fait. À appeler une fois l'action réussie, dans une action ou une route.
export function signaler(action: string, details: Details | ((supabase: Client) => Promise<Details>) = {}) {
  apresLaReponse(async () => {
    const supabase = await createClient();
    const [d, profil, h] = await Promise.all([typeof details === "function" ? details(supabase) : details, monProfil(), headers()]);
    let cible = d.cible;
    if (d.membre) {
      const { data } = await supabase.from("equipe").select("nom").eq("email", d.membre.toLowerCase()).maybeSingle();
      cible = nomSeul(data?.nom, "un membre de l'équipe");
    }
    const origine = `${h.get("x-forwarded-proto") ?? "https"}://${h.get("x-forwarded-host") ?? h.get("host")}`;
    const partent = envois({
      action,
      libelle: libelleAction(action),
      qui: profil && nomSeul(profil.nom, "un membre de l'équipe"),
      cible,
      montant: d.montant != null ? eurCourt(Number(d.montant)) : null,
      lien: d.chemin ? `${origine}${d.chemin}` : null,
    });
    await Promise.all(partent.map(envoyerDiscord));
  });
}

const JOURS_LUS = 7;
// Les vrais appels, sans les étapes que les responsables notent ensuite (conclu, client, perdu…).
const APPELS = ["pas_de_reponse", "a_rappeler", "interesse", "audit_envoye", "rendez_vous", "refus", "hors_cible", "ne_plus_contacter"];

const jourLong = new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long", timeZone: "Europe/Paris" });

// Une connexion vient de s'ouvrir. Si c'est la première d'un responsable aujourd'hui, le bilan part.
// Lu avec les droits de ce responsable : le site n'a pas besoin d'une clé qui ouvre toute la base.
export function signalerBilan() {
  apresLaReponse(async () => {
    const supabase = await createClient();
    const profil = await monProfil();
    if (profil?.role !== "admin") return;
    const midi = Date.parse(`${jourDeParis()}T12:00:00Z`);
    const minuits = Array.from({ length: JOURS_LUS + 1 }, (_, i) => heureDeParis(`${jourDeParis(new Date(midi - i * 86_400_000))}T00:00`)!);
    const { data: admins } = await supabase.from("equipe").select("email").eq("role", "admin");
    const { data: connexions } = await supabase
      .from("connexions")
      .select("email, debut")
      .in("email", (admins ?? []).map((a) => a.email))
      .gte("debut", minuits[JOURS_LUS])
      .order("debut");
    const rang = debutBilan(connexions ?? [], profil.email, minuits, Date.now());
    if (!rang) return;

    const compter = async (table: string, resultats?: string[]) => {
      let q = supabase.from(table).select("id", { count: "exact", head: true }).gte("cree_le", minuits[rang]).lt("cree_le", minuits[0]);
      if (resultats) q = q.in("resultat", resultats);
      const { count, error } = await q;
      // Mieux vaut pas de bilan qu'un chiffre faux.
      if (error || count == null) throw new Error("Bilan illisible");
      return count;
    };
    const [appels, rendezVous, transmis, signes] = await Promise.all([
      compter("appels", APPELS),
      compter("appels", ["rendez_vous"]),
      compter("relais"),
      compter("contrats"),
    ]);
    const jour = (i: number) => jourLong.format(new Date(Date.parse(minuits[i]) + 12 * 3_600_000));
    const periode = rang === 1 ? jour(1) : `du ${jour(rang)} au ${jour(1)}`;
    const texte = texteBilan(periode, { appels, rendezVous, transmis, signes } satisfies Chiffres);
    if (texte) await envoyerDiscord({ salon: "activite", texte });
  });
}
