import { NouveauMessage } from "@/app/(app)/messages/formulaire";
import type { Message } from "@/lib/messages";
import { dateCourte } from "@/lib/recherches";
import { createClient } from "@/lib/supabase/server";

// Une conversation : celle d'un prospect, ou le fil général d'un appelant (hors prospect).
// L'ouvrir marque comme lus les messages venus de l'autre côté.
export async function Fil({ appelant, admin, prospect }: { appelant: string; admin: boolean; prospect?: string }) {
  const supabase = await createClient();
  let q = supabase.from("messages").select("*").ilike("appelant_email", appelant).order("cree_le");
  if (prospect) {
    await supabase.rpc("marquer_lus_prospect", { prospect_: prospect });
    q = q.eq("prospect_id", prospect);
  } else {
    await supabase.rpc("marquer_lus", { appelant_: appelant });
    q = q.is("prospect_id", null);
  }
  const messages = ((await q).data ?? []) as Message[];

  return (
    <>
      {messages.length === 0 ? (
        <p className="text-sm text-neutral-500">
          {prospect
            ? admin
              ? "Pas encore de message sur ce prospect. Pose ta question à l'appelant."
              : "Une question, une nouvelle (« il m'a dit ça, il faut le rappeler ») ? Écris ici : les responsables répondent quand ils peuvent."
            : "Pas encore de message."}
        </p>
      ) : (
        <ol className="flex flex-col gap-3">
          {messages.map((m) => {
            const moi = m.de_admin === admin;
            return (
              <li key={m.id} className={`flex ${moi ? "justify-end" : "justify-start"}`}>
                <div className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm ${moi ? "bg-emerald-100" : "border border-neutral-200"}`}>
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
      <div className="mt-4">
        <NouveauMessage
          appelant={appelant}
          prospect={prospect}
          indication={prospect ? "Question ou mise à jour sur ce prospect…" : "Ton message…"}
        />
      </div>
    </>
  );
}
