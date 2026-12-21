import Link from "next/link";

export default function PageIntrouvable() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center p-8 text-center">
      <h1 className="text-2xl font-semibold">Page introuvable</h1>
      <p className="mt-2 text-neutral-600">Cette page n&apos;existe pas, ou tu n&apos;y as pas accès.</p>
      <Link href="/" className="mt-6 underline">
        Revenir à l&apos;accueil
      </Link>
    </main>
  );
}
