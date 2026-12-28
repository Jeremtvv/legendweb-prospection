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
      <main className="mx-auto flex w-full max-w-[760px] flex-1 flex-col px-[clamp(16px,4vw,32px)] pt-6 pb-12">
        <FormulaireCandidature />
      </main>
      <PiedDePage />
    </>
  );
}
