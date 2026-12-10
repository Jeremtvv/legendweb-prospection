// Ce qui s'affiche pendant qu'une page charge : des blocs gris qui pulsent, à la place
// d'un écran vide, pour que le changement de page reste fluide.
export function Squelette({ className = "mt-6" }: { className?: string }) {
  return (
    <div className={`${className} animate-pulse`} aria-busy="true" aria-label="Chargement">
      <div className="h-7 w-1/3 rounded-lg bg-neutral-100" />
      <div className="mt-3 h-4 w-1/2 rounded bg-neutral-100" />
      <div className="mt-8 grid gap-4 sm:grid-cols-3">
        <div className="h-24 rounded-2xl bg-neutral-100" />
        <div className="h-24 rounded-2xl bg-neutral-100" />
        <div className="h-24 rounded-2xl bg-neutral-100" />
      </div>
      <div className="mt-6 h-48 rounded-2xl bg-neutral-100" />
    </div>
  );
}
