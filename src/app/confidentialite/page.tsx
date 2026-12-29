import type { Metadata } from "next";
import { PageTexte, Partie } from "@/components/page-texte";

export const metadata: Metadata = { title: "Confidentialité — Legend Web" };

const CONTACT = (
  <a href="mailto:contact@legendweb.fr" className="underline">
    contact@legendweb.fr
  </a>
);

export default function Confidentialite() {
  return (
    <PageTexte titre="Confidentialité" maj="28 décembre 2026">
      <Partie titre="Qui est responsable">
        <p>
          Kylian Guillermier, entrepreneur individuel exerçant sous le nom commercial Legend Web, SIREN 108 858 622, 80
          avenue Charles de Gaulle, 92350 Le Plessis-Robinson. Pour toute question : {CONTACT}.
        </p>
      </Partie>
      <Partie titre="Tu postules pour devenir appelant">
        <p>
          Nous gardons ce que tu écris dans le formulaire : prénom, nom, email, téléphone, ville, situation,
          disponibilité, expérience et motivation, ainsi que ton CV, que seuls les responsables peuvent ouvrir. Cela sert seulement à étudier ta candidature et à te répondre, avec
          ton accord. Ces informations sont gardées deux ans au plus après notre dernier échange.
        </p>
      </Partie>
      <Partie titre="Tu fais partie de l'équipe">
        <p>
          Nous gardons ton compte (nom, email, zone), tes recherches, tes appels notés, tes messages, tes missions si tu
          es stagiaire, et tes coordonnées de facturation si nous te payons des commissions. Cela sert à faire fonctionner l&apos;outil et à respecter le contrat
          qui nous lie. Les factures sont gardées dix ans, comme la loi le demande.
        </p>
        <p>
          Nous enregistrons aussi tes heures de connexion à l&apos;outil et tes actions importantes : recherche lancée,
          prospect transmis, versement demandé, IBAN changé, fichier de clients téléchargé et, pour les responsables,
          contrats, virements, emails envoyés, accès et tarifs. Cela sert à suivre l&apos;activité et à protéger les
          données. Seuls les responsables voient ces informations, effacées au bout de six mois.
        </p>
      </Partie>
      <Partie titre="Votre entreprise a été appelée">
        <p>
          Nous appelons des professionnels pour leur présenter Legend Web. Pour cela, nous gardons des informations
          sur l&apos;entreprise : nom, adresse, activité, nom des dirigeants, téléphone et site, ainsi que le résultat de
          nos appels. Elles viennent du registre public des entreprises (annuaire-entreprises.data.gouv.fr) et du site
          de l&apos;entreprise ; un numéro peut aussi être ajouté à la main par la personne qui vous appelle. Nous nous
          appuyons sur notre intérêt légitime à proposer un service utile à votre activité. Ces informations sont
          gardées trois ans au plus après notre dernier échange.
        </p>
        <p>
          Vous ne voulez plus être appelé ? Dites-le pendant l&apos;appel ou écrivez à {CONTACT} : nous le notons
          définitivement. Nous gardons alors seulement de quoi vous reconnaître, pour ne plus vous rappeler.
        </p>
      </Partie>
      <Partie titre="Qui peut voir ces données">
        <p>
          Les responsables de Legend Web et, pour les entreprises qu&apos;il suit, l&apos;appelant concerné. Nous ne les
          vendons à personne. Nos prestataires techniques les traitent pour nous : Vercel (site), Supabase (base de
          données, à Francfort), Brevo (emails) et Anthropic (préparation du texte d&apos;appel et réponses aux
          questions des responsables, à partir de la fiche et du site de l&apos;entreprise). Vercel et Anthropic sont des sociétés américaines : des données peuvent donc être traitées
          hors de l&apos;Union européenne, avec les garanties prévues par leurs contrats.
        </p>
      </Partie>
      <Partie titre="Cookies et connexion">
        <p>
          Pour bloquer les essais de mot de passe à répétition, une empreinte de l&apos;adresse IP est gardée au plus un
          jour à chaque essai de connexion.
        </p>
        <p>
          Ce site ne dépose aucun cookie publicitaire ni de mesure d&apos;audience. Les seuls cookies utilisés gardent la
          connexion des membres de l&apos;équipe.
        </p>
      </Partie>
      <Partie titre="Vos droits">
        <p>
          Vous pouvez demander à voir vos données, les corriger, les faire effacer, en limiter l&apos;usage ou vous y
          opposer, en écrivant à {CONTACT}. Nous répondons sous un mois. Vous pouvez aussi vous adresser à la CNIL
          (cnil.fr).
        </p>
      </Partie>
    </PageTexte>
  );
}
