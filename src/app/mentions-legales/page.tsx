import type { Metadata } from "next";
import Link from "next/link";
import { PageTexte, Partie } from "@/components/page-texte";

export const metadata: Metadata = { title: "Mentions légales — Legend Web" };

// Mêmes informations que legendweb.fr/mentions-legales : si elles changent là-bas, les changer ici aussi
// (et dans la fonction demander_versement, pour les factures).
export default function MentionsLegales() {
  return (
    <PageTexte titre="Mentions légales" maj="16 décembre 2026">
      <Partie titre="Éditeur du site">
        <p>Ce site est l&apos;espace de travail des appelants de Legend Web. Il est édité par :</p>
        <p>
          Kylian Guillermier, entrepreneur individuel (micro-entreprise), exerçant sous le nom commercial Legend Web
          <br />
          80 avenue Charles de Gaulle, 92350 Le Plessis-Robinson, France
          <br />
          SIREN : 108 858 622, SIRET : 108 858 622 00013
          <br />
          TVA non applicable, article 293 B du Code général des impôts
          <br />
          Email :{" "}
          <a href="mailto:contact@legendweb.fr" className="underline">
            contact@legendweb.fr
          </a>
          <br />
          Téléphone : 06 69 41 63 13
        </p>
        <p>Directeur de la publication : Kylian Guillermier.</p>
      </Partie>
      <Partie titre="Hébergement">
        <p>
          Site : Vercel Inc., 440 N Barranca Avenue #4133, Covina, CA 91723, États-Unis (vercel.com).
          <br />
          Base de données et comptes : Supabase Inc., 970 Toa Payoh North #07-04, Singapour 318992 (supabase.com). Les
          données sont stockées dans l&apos;Union européenne, à Francfort.
        </p>
      </Partie>
      <Partie titre="Données personnelles">
        <p>
          Ce que nous gardons, pourquoi et comment le faire effacer est expliqué sur la page{" "}
          <Link href="/confidentialite" className="underline">
            Confidentialité
          </Link>
          .
        </p>
      </Partie>
    </PageTexte>
  );
}
