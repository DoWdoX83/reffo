import Link from "next/link";
import { LegalPage } from "@/components/legal-page";
import { LEGAL_PATHS, legal } from "@/lib/legal";
import { pageMetadata } from "@/lib/seo";

const PATH = LEGAL_PATHS.partnerTerms;

export const metadata = pageMetadata({
  title: "Conditions générales d'utilisation pour les apporteurs d'affaires",
  description:
    "Conditions d'utilisation de l'espace apporteur Reffo : recommandations, données des prospects, contrats, commissions et paiements.",
  path: PATH,
});

const mail = <a href={`mailto:${legal.email}`}>{legal.email}</a>;

export default function PartnerTermsPage() {
  return (
    <LegalPage
      path={PATH}
      title="Conditions générales d'utilisation pour les apporteurs d'affaires"
      crumb="CGU apporteurs"
    >
      <p>
        Les présentes conditions générales d&apos;utilisation (les « CGU ») régissent
        l&apos;utilisation de l&apos;espace apporteur de Reffo. Reffo est une marque exploitée par{" "}
        {legal.company}, {legal.form} au capital de {legal.capital}, {legal.rcs}, dont le siège
        social est situé {legal.address} (l&apos;« Éditeur »).
      </p>

      <h2>1. Acceptation</h2>
      <p>
        Les CGU sont acceptées en cochant la case prévue lors de la création du compte. Elles
        s&apos;appliquent à toute personne, particulier ou professionnel, qui utilise l&apos;espace
        apporteur (l&apos;« Apporteur »). L&apos;Apporteur doit être majeur.
      </p>

      <h2>2. Le service</h2>
      <p>
        L&apos;espace apporteur est <strong>gratuit</strong>. Il permet à l&apos;Apporteur de
        recommander des prospects aux entreprises avec lesquelles il travaille (les « Entreprises
        »), de suivre l&apos;avancement des affaires, de signer ses contrats d&apos;apport, de
        consulter ses commissions et, le cas échéant, de recevoir leur paiement. Un même compte peut
        être relié à plusieurs Entreprises.
      </p>

      <h2>3. Relation avec les Entreprises</h2>
      <p>
        Le contrat d&apos;apport d&apos;affaires est conclu directement entre l&apos;Apporteur et
        chaque Entreprise. L&apos;Éditeur fournit un outil technique : il n&apos;est pas partie à ce
        contrat, n&apos;agit pas comme intermédiaire et ne garantit ni l&apos;acceptation d&apos;une
        recommandation, ni la conclusion d&apos;une affaire, ni le montant ou le paiement d&apos;une
        commission. Les commissions sont dues par l&apos;Entreprise, selon le contrat conclu avec
        elle. Tout désaccord sur une commission se règle entre l&apos;Apporteur et
        l&apos;Entreprise.
      </p>

      <h2>4. Compte</h2>
      <p>
        L&apos;Apporteur fournit des informations exactes et à jour, notamment son identité et ses
        coordonnées bancaires. Il garde ses identifiants confidentiels et répond des actions
        réalisées depuis son compte.
      </p>

      <h2>5. Recommandations et données des prospects</h2>
      <p>Avant de recommander un prospect, l&apos;Apporteur s&apos;engage à :</p>
      <ul>
        <li>
          avoir obtenu son accord pour que ses coordonnées soient transmises à l&apos;Entreprise et
          qu&apos;elle le contacte ;
        </li>
        <li>
          transmettre des informations exactes, limitées à ce qui est utile à l&apos;affaire ;
        </li>
        <li>
          ne transmettre aucune donnée sensible (santé, opinions, situation pénale, etc.) ni aucune
          information obtenue de manière déloyale.
        </li>
      </ul>
      <p>L&apos;Apporteur est responsable de la licéité des recommandations qu&apos;il transmet.</p>

      <h2>6. Statut et obligations de l&apos;Apporteur</h2>
      <p>
        L&apos;Apporteur agit en toute indépendance. Il lui appartient de respecter les règles qui
        s&apos;appliquent à sa situation, notamment :
      </p>
      <ul>
        <li>
          déclarer les commissions perçues à l&apos;administration fiscale et, si son activité
          devient régulière, adopter le statut adapté (par exemple micro-entrepreneur) ;
        </li>
        <li>
          dans les secteurs réglementés (assurance, crédit, services financiers, immobilier),
          détenir les immatriculations ou habilitations requises, par exemple l&apos;immatriculation
          à l&apos;ORIAS, ou limiter son intervention à une simple mise en relation lorsque la
          réglementation le permet. L&apos;Apporteur ne fournit aucun conseil au prospect au nom de
          l&apos;Entreprise.
        </li>
      </ul>

      <h2>7. Signature des contrats</h2>
      <p>
        Les contrats d&apos;apport peuvent être signés électroniquement dans Reffo. La signature est
        réalisée depuis le compte de l&apos;Apporteur, après saisie d&apos;un code à usage unique
        envoyé par e-mail. Le document signé est figé et horodaté, et des éléments de preuve sont
        conservés (identité, e-mail, adresse IP, navigateur, date et heure). L&apos;Apporteur
        reconnaît que cette signature électronique l&apos;engage au même titre qu&apos;une signature
        manuscrite (articles 1366 et 1367 du Code civil).
      </p>

      <h2>8. Paiement des commissions</h2>
      <p>Selon le choix de chaque Entreprise, les commissions sont payées :</p>
      <ul>
        <li>
          <strong>directement par l&apos;Entreprise</strong>, en dehors de Reffo. Les coordonnées
          bancaires de l&apos;Apporteur lui sont alors communiquées pour effectuer le virement ;
        </li>
        <li>
          <strong>via Reffo</strong> : les virements sont exécutés par Stripe, établissement de
          paiement agréé. L&apos;Apporteur accepte alors les conditions de Stripe et sa vérification
          d&apos;identité. Le versement intervient après encaissement des fonds auprès de
          l&apos;Entreprise. Ce service est gratuit pour l&apos;Apporteur.
        </li>
      </ul>
      <p>
        L&apos;Éditeur ne détient pas les fonds et ne répond pas d&apos;un retard ou d&apos;un
        défaut de paiement de l&apos;Entreprise, ni des délais ou refus imputables à Stripe ou aux
        banques.
      </p>

      <h2>9. Utilisations interdites</h2>
      <p>Il est interdit notamment :</p>
      <ul>
        <li>de transmettre des recommandations fictives, frauduleuses ou en double ;</li>
        <li>d&apos;usurper l&apos;identité d&apos;un tiers ;</li>
        <li>d&apos;utiliser le service pour envoyer des sollicitations non désirées ;</li>
        <li>de porter atteinte à la sécurité ou au fonctionnement du service.</li>
      </ul>

      <h2>10. Suspension et fermeture du compte</h2>
      <p>
        L&apos;Apporteur peut demander la fermeture de son compte à tout moment à {mail}. Les
        contrats signés, relevés et données de paiement sont conservés pendant les durées imposées
        par la loi. L&apos;Éditeur peut suspendre ou fermer un compte en cas de manquement aux CGU,
        après avoir invité l&apos;Apporteur à s&apos;expliquer, sauf urgence ou fraude.
      </p>

      <h2>11. Responsabilité</h2>
      <p>
        L&apos;Éditeur met en œuvre les moyens raisonnables pour assurer le bon fonctionnement du
        service, sans garantie de disponibilité continue. Il ne répond pas des actes des Entreprises
        ni des prospects, ni des dommages indirects.
      </p>

      <h2>12. Données personnelles</h2>
      <p>
        Le traitement des données de l&apos;Apporteur est décrit dans la{" "}
        <Link href={LEGAL_PATHS.privacy}>politique de confidentialité</Link>. Les données qu&apos;un
        Apporteur partage avec une Entreprise (affaires, contrats, commissions) sont également
        traitées par cette Entreprise, qui en est responsable pour ce qui la concerne.
      </p>

      <h2>13. Propriété intellectuelle</h2>
      <p>
        Le service, le logiciel et la marque Reffo restent la propriété de l&apos;Éditeur.
        L&apos;Apporteur dispose d&apos;un droit d&apos;utilisation personnel, non exclusif et non
        cessible, pendant la durée de son inscription.
      </p>

      <h2>14. Modification des CGU</h2>
      <p>
        L&apos;Éditeur peut modifier les CGU. L&apos;Apporteur en est informé par e-mail ou dans
        l&apos;application avant leur entrée en vigueur. S&apos;il les refuse, il peut fermer son
        compte.
      </p>

      <h2>15. Droit applicable et litiges</h2>
      <p>
        Les CGU sont soumises au droit français. En cas de difficulté, l&apos;Apporteur peut
        d&apos;abord écrire à {mail} pour rechercher une solution amiable. À défaut, si
        l&apos;Apporteur agit en tant que professionnel, le litige est porté devant le tribunal de
        commerce dans le ressort duquel se trouve le siège social de l&apos;Éditeur. Si
        l&apos;Apporteur est un particulier, il peut saisir la juridiction de son domicile ou celle
        du siège de l&apos;Éditeur.
      </p>
    </LegalPage>
  );
}
