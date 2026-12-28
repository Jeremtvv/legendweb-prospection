import Link from "next/link";

export default function PageIntrouvable() {
  return (
    <main className="page">
      <section className="carte-verte w-full max-w-[760px] self-center">
        <h1>Cette page n&apos;existe pas</h1>
        <p className="text-xl leading-snug text-encre-douce">Elle a peut-être changé d&apos;adresse, ou tu n&apos;y as pas accès.</p>
        <Link href="/" className="bouton min-h-[60px]! self-start">
          Revenir à l&apos;accueil
        </Link>
      </section>
    </main>
  );
}
