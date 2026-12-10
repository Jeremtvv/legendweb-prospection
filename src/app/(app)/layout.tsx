import { Entete } from "@/components/entete";

// Le menu reste en place d'une page à l'autre : il n'est pas recalculé à chaque clic.
export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      <Entete />
      {children}
    </>
  );
}
