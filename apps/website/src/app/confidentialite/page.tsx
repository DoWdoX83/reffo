import { Breadcrumbs } from "@/components/blocks";
import { JsonLd } from "@/components/json-ld";
import { Container } from "@/components/layout";
import { breadcrumbLd, pageMetadata } from "@/lib/seo";

const PATH = "/confidentialite";
const crumbs = [{ name: "Confidentialité", path: PATH }];

export const metadata = pageMetadata({
  title: "Politique de confidentialité",
  description:
    "Comment Reffo traite les données personnelles des visiteurs du site, des entreprises clientes et des apporteurs d'affaires.",
  path: PATH,
});

export default function PrivacyPage() {
  return (
    <Container className="flex max-w-3xl flex-col gap-8 py-12 sm:py-16">
      <JsonLd data={breadcrumbLd(crumbs)} />
      <Breadcrumbs crumbs={crumbs} />
      <article className="prose-reffo">
        <h1 className="text-4xl font-bold tracking-[-0.03em]">Politique de confidentialité</h1>

        <h2>Responsable du traitement</h2>
        <p>
          Le responsable du traitement est [à compléter : dénomination sociale et adresse]. Pour
          toute question relative à vos données : [adresse e-mail de contact].
        </p>

        <h2>Visiteurs du site</h2>
        <p>
          Ce site de présentation ne dépose aucun cookie de mesure d&apos;audience ni de publicité et
          ne vous demande aucune donnée personnelle. Les journaux techniques de l&apos;hébergeur
          (adresse IP, date, page consultée) peuvent être conservés pour des raisons de sécurité.
        </p>

        <h2>Utilisateurs de la plateforme</h2>
        <p>
          Lorsque vous créez un compte entreprise ou apporteur, nous traitons les données nécessaires
          au service : identité, coordonnées professionnelles, affaires transmises, commissions et,
          le cas échéant, informations de paiement. Ces traitements reposent sur l&apos;exécution du
          contrat et sur nos obligations légales (comptables et fiscales notamment).
        </p>
        <p>
          Les données des prospects transmises par un apporteur ne sont accessibles qu&apos;à
          l&apos;entreprise concernée et à l&apos;apporteur qui les a transmises. L&apos;apporteur
          confirme avoir obtenu l&apos;accord du prospect pour être recontacté.
        </p>

        <h2>Sous-traitants</h2>
        <p>
          Nous faisons appel à des prestataires pour l&apos;hébergement des données et, pour le
          paiement des commissions via la plateforme, à Stripe, prestataire de services de paiement
          agréé. [à compléter : liste et localisation des sous-traitants].
        </p>

        <h2>Durée de conservation</h2>
        <p>
          Les données sont conservées pendant la durée du compte, puis archivées pendant les durées
          imposées par la loi (notamment dix ans pour les pièces comptables). [à compléter si
          nécessaire].
        </p>

        <h2>Vos droits</h2>
        <p>
          Vous disposez d&apos;un droit d&apos;accès, de rectification, d&apos;effacement, de
          limitation, d&apos;opposition et de portabilité de vos données. Pour les exercer, écrivez à
          [adresse e-mail de contact]. Vous pouvez également introduire une réclamation auprès de la
          CNIL.
        </p>
      </article>
    </Container>
  );
}
