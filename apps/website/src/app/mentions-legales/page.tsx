import Link from "next/link";
import { LegalPage } from "@/components/legal-page";
import { LEGAL_PATHS, legal } from "@/lib/legal";
import { pageMetadata } from "@/lib/seo";
import { site } from "@/lib/site";

const PATH = LEGAL_PATHS.legalNotice;

export const metadata = pageMetadata({
  title: "Mentions légales",
  description:
    "Mentions légales du site Reffo : éditeur, directeur de la publication, hébergement.",
  path: PATH,
});

export default function LegalNoticePage() {
  return (
    <LegalPage path={PATH} title="Mentions légales">
      <h2>Éditeur du site</h2>
      <p>
        Le site {site.url.replace(/^https?:\/\//, "")} et les applications Reffo sont édités par{" "}
        <strong>{legal.company}</strong>, {legal.form} au capital de {legal.capital}, immatriculée
        sous le numéro {legal.rcs}, dont le siège social est situé {legal.address}.
      </p>
      <p>
        Numéro de TVA intracommunautaire : {legal.vat}
        <br />
        Contact : <a href={`mailto:${legal.email}`}>{legal.email}</a>
      </p>
      <p>Reffo est une marque exploitée par {legal.company}.</p>

      <h2>Directeur de la publication</h2>
      <p>Le président de {legal.company}.</p>

      <h2>Hébergement</h2>
      <p>
        Le site et les applications sont hébergés par {legal.host.name}, {legal.host.address} (
        <a href={legal.host.url} rel="noreferrer">
          {legal.host.url.replace(/^https?:\/\//, "")}
        </a>
        ).
      </p>
      <p>
        Les données de la plateforme sont stockées dans l&apos;Union européenne (Irlande) par
        Supabase Inc.
      </p>

      <h2>Propriété intellectuelle</h2>
      <p>
        L&apos;ensemble des contenus de ce site (textes, visuels, logo, marque Reffo, logiciel) est
        protégé par le droit de la propriété intellectuelle et appartient à {legal.company}. Toute
        reproduction ou représentation, totale ou partielle, sans autorisation préalable écrite est
        interdite.
      </p>

      <h2>Conditions d&apos;utilisation</h2>
      <p>
        L&apos;utilisation de la plateforme est régie par les{" "}
        <Link href={LEGAL_PATHS.companyTerms}>conditions générales de vente</Link> pour les
        entreprises et par les{" "}
        <Link href={LEGAL_PATHS.partnerTerms}>conditions générales d&apos;utilisation</Link> pour
        les apporteurs d&apos;affaires.
      </p>

      <h2>Données personnelles</h2>
      <p>
        Pour en savoir plus sur le traitement de vos données et sur les cookies, consultez notre{" "}
        <Link href={LEGAL_PATHS.privacy}>politique de confidentialité</Link>.
      </p>
    </LegalPage>
  );
}
