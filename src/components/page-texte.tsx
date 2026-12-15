import { PiedDePage } from "@/components/entete-public";

// Mise en page des pages légales : un titre, des parties, du texte.
export function PageTexte({ titre, maj, children }: { titre: string; maj: string; children: React.ReactNode }) {
  return (
    <>
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-14 md:py-20">
        <h1 className="text-3xl font-semibold tracking-tight md:text-4xl">{titre}</h1>
        <p className="mt-2 text-sm text-neutral-500">Dernière mise à jour : {maj}</p>
        {children}
      </main>
      <PiedDePage />
    </>
  );
}

export function Partie({ titre, children }: { titre: string; children: React.ReactNode }) {
  return (
    <section className="mt-10">
      <h2 className="text-xl font-semibold">{titre}</h2>
      <div className="mt-3 flex flex-col gap-3 leading-relaxed text-neutral-700">{children}</div>
    </section>
  );
}
