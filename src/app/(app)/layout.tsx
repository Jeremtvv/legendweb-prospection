import { Presence } from "@/components/presence";

// La barre du haut est dans le layout racine : elle reste en place d'une page à l'autre.
export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      <Presence />
      {children}
    </>
  );
}
