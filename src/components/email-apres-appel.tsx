import { BoutonCopier } from "@/components/bouton-copier";

export type EmailApres = { objet: string; texte: string; date: string };

// Réservé aux responsables. Rien ne part d'ici : on copie, on complète, on envoie depuis sa messagerie.
export function EmailApresAppel({ email }: { email: EmailApres }) {
  return (
    <>
      <h2 className="text-lg font-semibold">Email d&apos;après-appel</h2>
      <p className="mt-1 text-sm text-neutral-600">
        À envoyer seulement si la personne s&apos;est montrée intéressée au téléphone. Complète les mots entre crochets et
        relis avant d&apos;envoyer. Rien ne part tout seul.
      </p>
      <div className="mt-4 flex flex-wrap items-start justify-between gap-3">
        <p className="min-w-0 flex-1">
          <span className="text-sm text-neutral-600">Objet : </span>
          <span className="font-medium">{email.objet}</span>
        </p>
        <BoutonCopier texte={email.objet} libelle="Copier l'objet" />
      </div>
      <div className="mt-4 whitespace-pre-line break-words rounded-xl border border-neutral-200 p-4 text-sm leading-relaxed">
        {email.texte}
      </div>
      <div className="mt-3">
        <BoutonCopier texte={email.texte} libelle="Copier l'email" />
      </div>
    </>
  );
}
