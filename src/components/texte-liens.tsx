const LIEN = /(https?:\/\/[^\s<>"]+[^\s<>".,;:!?)])/;

// Un texte écrit par quelqu'un de l'équipe : les retours à la ligne sont gardés et les adresses web se cliquent.
export function TexteLiens({ texte, className = "" }: { texte: string; className?: string }) {
  return (
    <p className={`break-words whitespace-pre-line ${className}`}>
      {texte.split(LIEN).map((t, i) =>
        i % 2 ? (
          <a key={i} href={t} target="_blank" rel="noreferrer" className="underline">
            {t}
          </a>
        ) : (
          t
        ),
      )}
    </p>
  );
}
