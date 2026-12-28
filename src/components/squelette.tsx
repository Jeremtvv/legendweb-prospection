// Ce qui s'affiche pendant qu'une page charge : des blocs gris qui pulsent, à la place
// d'un écran vide, pour que le changement de page reste fluide.
export function Squelette({ className = "mt-6" }: { className?: string }) {
  return (
    <div className={`${className} animate-pulse`} aria-busy="true" aria-label="Chargement">
      <div className="h-12 w-2/3 max-w-xl rounded-[28px] bg-carte" />
      <div className="mt-3 h-5 w-1/3 rounded-lg bg-carte" />
      <div className="mt-8 grid gap-4 sm:grid-cols-3">
        <div className="h-24 rounded-[28px] bg-carte" />
        <div className="h-24 rounded-[28px] bg-carte" />
        <div className="h-24 rounded-[28px] bg-carte" />
      </div>
      <div className="mt-6 h-48 rounded-[28px] bg-carte" />
    </div>
  );
}
