import Link from "next/link";
import { Breadcrumbs } from "@/components/blocks";
import { JsonLd } from "@/components/json-ld";
import { Container } from "@/components/layout";
import { breadcrumbLd, pageMetadata } from "@/lib/seo";
import { site } from "@/lib/site";

const PATH = "/mentions-legales";
const crumbs = [{ name: "Mentions légales", path: PATH }];

export const metadata = pageMetadata({
  title: "Mentions légales",
  description: "Mentions légales du site Reffo : éditeur, directeur de la publication, hébergement.",
  path: PATH,
});

export default function LegalNoticePage() {
  return (
    <Container className="flex max-w-3xl flex-col gap-8 py-12 sm:py-16">
      <JsonLd data={breadcrumbLd(crumbs)} />
      <Breadcrumbs crumbs={crumbs} />
      <article className="prose-reffo">
        <h1 className="text-4xl font-bold tracking-[-0.03em]">Mentions légales</h1>

        <h2>Éditeur du site</h2>
        <p>
          Le site {site.url.replace(/^https?:\/\//, "")} est édité par [à compléter : dénomination
          sociale], [forme juridique] au capital de [montant] €, immatriculée au RCS de [ville] sous
          le numéro [SIREN], dont le siège social est situé [adresse].
        </p>
        <p>
          Numéro de TVA intracommunautaire : [à compléter].
          <br />
          Contact : [adresse e-mail de contact].
        </p>

        <h2>Directeur de la publication</h2>
        <p>[à compléter : nom du directeur de la publication].</p>

        <h2>Hébergement</h2>
        <p>[à compléter : nom, adresse et téléphone de l&apos;hébergeur du site].</p>

        <h2>Propriété intellectuelle</h2>
        <p>
          L&apos;ensemble des contenus de ce site (textes, visuels, logo, marque Reffo) est protégé
          par le droit de la propriété intellectuelle. Toute reproduction sans autorisation préalable
          est interdite.
        </p>

        <h2>Données personnelles</h2>
        <p>
          Pour en savoir plus sur le traitement de vos données, consultez notre{" "}
          <Link href="/confidentialite">politique de confidentialité</Link>.
        </p>
      </article>
    </Container>
  );
}
