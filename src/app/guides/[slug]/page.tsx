import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Entete } from "@/components/entete";
import { type Bloc, GUIDES, trouverGuide } from "@/lib/guides";

export function generateStaticParams() {
  return GUIDES.map((g) => ({ slug: g.slug }));
}

export default function GuidePage(props: PageProps<"/guides/[slug]">) {
  return (
    <div className="flex flex-1 flex-col">
      <Entete />
      <main className="mx-auto w-full max-w-3xl flex-1 p-6 md:p-10">
        <Link href="/guides" className="text-sm text-neutral-600 hover:text-neutral-900">
          ← Guides
        </Link>
        <Suspense>
          <Article params={props.params} />
        </Suspense>
      </main>
    </div>
  );
}

async function Article({ params }: Pick<PageProps<"/guides/[slug]">, "params">) {
  const guide = trouverGuide((await params).slug);
  if (!guide) notFound();
  return (
    <>
        <h1 className="mt-4 text-3xl font-semibold">{guide.titre}</h1>
        <p className="mt-2 text-neutral-600">{guide.resume}</p>
        {guide.sections.map((s) => (
          <section key={s.titre} className="mt-10">
            <h2 className="text-xl font-semibold">{s.titre}</h2>
            <div className="mt-3 flex flex-col gap-4 leading-relaxed">
              {s.blocs.map((b, i) => (
                <Contenu key={i} bloc={b} />
              ))}
            </div>
          </section>
        ))}
        {guide.sources && (
          <section className="mt-10 border-t border-neutral-200 pt-6 text-sm">
            <p className="font-medium">Pour aller plus loin</p>
            <ul className="mt-2 flex flex-col gap-1">
              {guide.sources.map((s) => (
                <li key={s.url}>
                  <a href={s.url} target="_blank" rel="noreferrer" className="text-emerald-700 underline">
                    {s.titre}
                  </a>
                </li>
              ))}
            </ul>
          </section>
        )}
    </>
  );
}

function Contenu({ bloc }: { bloc: Bloc }) {
  if ("texte" in bloc) return <p className="text-neutral-800">{bloc.texte}</p>;
  if ("liste" in bloc)
    return (
      <ul className="flex list-disc flex-col gap-2 pl-5 text-neutral-800">
        {bloc.liste.map((l) => (
          <li key={l}>{l}</li>
        ))}
      </ul>
    );
  if ("encadre" in bloc)
    return (
      <p className="rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-emerald-900">{bloc.encadre}</p>
    );
  return (
    <dl className="flex flex-col gap-3">
      {bloc.questions.map(({ q, r }) => (
        <div key={q} className="rounded-xl border border-neutral-200 p-4">
          <dt className="font-medium">{q}</dt>
          <dd className="mt-1 text-neutral-700">{r}</dd>
        </div>
      ))}
    </dl>
  );
}
