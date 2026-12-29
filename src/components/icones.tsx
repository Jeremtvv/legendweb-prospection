import type { ReactNode } from "react";

// Les pictogrammes du site, tous au même trait.
const DESSINS = {
  accueil: <><path d="M4 11l8-7 8 7v8.5H4z" /><path d="M10 19.5V14h4v5.5" /></>,
  telephone: <path d="M6.5 3.5h3l1.5 4.5-2 1.5a12 12 0 0 0 5.5 5.5l1.5-2 4.5 1.5v3a2 2 0 0 1-2.2 2A17 17 0 0 1 4.5 5.7a2 2 0 0 1 2-2.2z" />,
  horloge: <><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5V12l3 2" /></>,
  loupe: <><circle cx="11" cy="11" r="6.5" /><path d="M16 16l4.5 4.5" /></>,
  euro: <><path d="M18 6.5a7 7 0 1 0 0 11" /><path d="M3.5 10.5H13M3.5 14H12" /></>,
  poignee: <path d="M4 13l4-6 4 2 4-2 4 6-5 5.5-3-2-3 2z" />,
  email: <><path d="M3.5 6h17v12.5h-17z" /><path d="M4 7l8 6 8-6" /></>,
  equipe: <><circle cx="9" cy="8.5" r="3.5" /><path d="M2.5 19.5c0-4 3-6 6.5-6s6.5 2 6.5 6" /><path d="M16 5.5a3.3 3.3 0 0 1 0 6.2M18 14c2.2.8 3.5 2.7 3.5 5.5" /></>,
  message: <path d="M4 5h16v11H10l-4.5 4V16H4z" />,
  droite: <path d="M5 12h14M13 6l6 6-6 6" />,
  mission: <><path d="M5 4.5h14v16H5z" /><path d="M8.5 12.5l2.5 2.5 4.5-5" /></>,
  gauche: <path d="M19 12H5M11 6l-6 6 6 6" />,
  coche: <path d="M5 12.5l4.5 4.5L19 7.5" />,
  plus: <path d="M12 5v14M5 12h14" />,
  croix: <path d="M6 6l12 12M18 6L6 18" />,
  bas: <path d="M6 9.5l6 6 6-6" />,
} satisfies Record<string, ReactNode>;

export type NomIcone = keyof typeof DESSINS;

export function Icone({ nom, taille = 22, className = "" }: { nom: NomIcone; taille?: number; className?: string }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 24 24"
      width={taille}
      height={taille}
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`shrink-0 ${className}`}
    >
      {DESSINS[nom]}
    </svg>
  );
}
