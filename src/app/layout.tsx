import type { Metadata } from "next";
import { Geist, Schibsted_Grotesk } from "next/font/google";
import "./globals.css";
import { EnteteAccueil } from "@/components/entete-public";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

// Les titres (maquettes du 28/12/2026).
const schibsted = Schibsted_Grotesk({
  variable: "--font-schibsted",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Legend Web — Prospection",
  description: "Outil interne de prospection de Legend Web",
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="fr" className={`${geistSans.variable} ${schibsted.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">
        {/* La barre du haut reste en place d'une page à l'autre (membre : menu de l'outil ; visiteur : Postuler). */}
        <EnteteAccueil />
        {children}
      </body>
    </html>
  );
}
