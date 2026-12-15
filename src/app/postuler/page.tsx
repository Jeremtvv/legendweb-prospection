import type { Metadata } from "next";
import { PiedDePage } from "@/components/entete-public";
import { ROBOTS_PAGE_PUBLIQUE } from "@/lib/indexation";
import { FormulaireCandidature } from "./formulaire";

export const metadata: Metadata = {
  title: "Postuler — Legend Web",
  description: "Deviens appelant pour Legend Web : à distance, à tes horaires, payé à la commission.",
  robots: ROBOTS_PAGE_PUBLIQUE,
};

export default function PagePostuler() {
  return (
    <>
      <main className="relative flex-1">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 top-0 h-96 bg-[radial-gradient(60%_60%_at_50%_0%,rgba(195,233,159,0.12),transparent)]"
        />
        <div className="relative mx-auto w-full max-w-3xl px-4 py-14 md:py-20">
          <h1 className="text-center text-4xl font-semibold tracking-tight text-balance md:text-5xl">
            Deviens appelant pour Legend Web
          </h1>
          <p className="mx-auto mt-4 max-w-xl text-center text-lg text-neutral-600">
            Deux minutes pour te présenter. On lit chaque candidature et on te répond, que ce soit oui ou
            non.
          </p>
          <div className="mt-10">
            <FormulaireCandidature />
          </div>
        </div>
      </main>
      <PiedDePage />
    </>
  );
}
