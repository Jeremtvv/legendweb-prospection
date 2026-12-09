import Link from "next/link";
import { NouveauMessage } from "@/app/messages/formulaire";
import type { Message } from "@/lib/messages";
import { dateCourte, nomPropre } from "@/lib/recherches";
import { createClient } from "@/lib/supabase/server";

// Le fil de conversation d'un appelant. L'ouvrir marque comme lus les messages de l'autre côté.
export async function Fil({ appelant, admin, prospect }: { appelant: string; admin: boolean; prospect?: string }) {
  const supabase = await createClient();
  await supabase.rpc("marquer_lus", { appelant_: appelant });
  const [{ data }, { data: relais }, { data: appels }] = await Promise.all([
    supabase.from("messages").select("*, prospects(nom)").ilike("appelant_email", appelant).order("cree_le"),
    supabase.from("relais").select("prospect_id, prospects(nom)").ilike("appelant_email", appelant),
    supabase
      .from("appels")
      .select("prospect_id, prospects(nom)")
      .ilike("auteur_email", appelant)
      .order("cree_le", { ascending: false })
      .limit(100),
  ]);
  const messages = (data ?? []) as Message[];

  // Les prospects dont on peut parler : ceux qu'il a transmis, puis ceux qu'il a appelés.
  const vus = new Map<string, string>();
  for (const l of [...(relais ?? []), ...(appels ?? [])]) {
    const nom = (l.prospects as unknown as { nom: string | null } | null)?.nom;
    if (!vus.has(l.prospect_id)) vus.set(l.prospect_id, nomPropre(nom) || "Prospect");
  }
  if (prospect && !vus.has(prospect)) {
    const { data: p } = await supabase.from("prospects").select("nom").eq("id", prospect).maybeSingle();
    if (p) vus.set(prospect, nomPropre(p.nom) || "Prospect");
  }

  return (
    <>
      {messages.length === 0 ? (
        <p className="mt-6 text-sm text-neutral-500">
          Pas encore de message. {admin ? "Pose ta question à l'appelant." : "Une question pour Jerem ou Kylian ? Écris ici."}
        </p>
      ) : (
        <ol className="mt-6 flex flex-col gap-3">
          {messages.map((m) => {
            const moi = m.de_admin === admin;
            return (
              <li key={m.id} className={`flex ${moi ? "justify-end" : "justify-start"}`}>
                <div
                  className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm ${
                    moi ? "bg-emerald-900/40 text-neutral-900" : "border border-neutral-200"
                  }`}
                >
                  {m.prospect_id && (
                    <Link href={`/prospects/${m.prospect_id}`} className="mb-1 block text-xs font-medium text-emerald-700 hover:underline">
                      À propos de : {nomPropre(m.prospects?.nom) || "Prospect"}
                    </Link>
                  )}
                  <p className="whitespace-pre-line">{m.texte}</p>
                  <p className="mt-1 text-xs text-neutral-500">
                    {m.auteur_email.split("@")[0]} · {dateCourte(m.cree_le)}
                    {moi && (m.lu_le ? " · lu" : " · pas encore lu")}
                  </p>
                </div>
              </li>
            );
          })}
        </ol>
      )}
      <div className="mt-6 rounded-2xl border border-neutral-200 p-5">
        <NouveauMessage appelant={appelant} prospects={[...vus].map(([id, nom]) => ({ id, nom }))} prospect={prospect} />
      </div>
    </>
  );
}
