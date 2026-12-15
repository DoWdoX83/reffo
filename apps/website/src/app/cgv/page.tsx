import Link from "next/link";
import { LegalPage } from "@/components/legal-page";
import { LEGAL_PATHS, legal } from "@/lib/legal";
import { pageMetadata } from "@/lib/seo";
import { site } from "@/lib/site";

const PATH = LEGAL_PATHS.companyTerms;

export const metadata = pageMetadata({
  title: "Conditions générales de vente",
  description:
    "Conditions générales de vente et d'utilisation de Reffo pour les entreprises : abonnement, facturation, paiement des commissions, responsabilités et données.",
  path: PATH,
});

const mail = <a href={`mailto:${legal.email}`}>{legal.email}</a>;

export default function CompanyTermsPage() {
  return (
    <LegalPage path={PATH} title="Conditions générales de vente" crumb="CGV">
      <p>
        Les présentes conditions générales de vente et d&apos;utilisation (les « CGV ») régissent
        l&apos;accès au logiciel Reffo par les entreprises. Reffo est une marque exploitée par{" "}
        {legal.company}, {legal.form} au capital de {legal.capital}, {legal.rcs}, dont le siège
        social est situé {legal.address} (l&apos;« Éditeur »).
      </p>

      <h2>1. Champ d&apos;application et acceptation</h2>
      <p>
        Le service est réservé aux professionnels agissant dans le cadre de leur activité. Les CGV
        sont acceptées en cochant la case prévue lors de la création du compte. La personne qui les
        accepte déclare disposer du pouvoir d&apos;engager l&apos;entreprise qu&apos;elle
        représente.
      </p>
      <p>
        Les CGV, l&apos;
        <Link href={LEGAL_PATHS.dataProcessing}>accord de traitement des données</Link> et la grille
        tarifaire en vigueur forment le contrat entre l&apos;Éditeur et le client. Ils prévalent sur
        toutes conditions générales d&apos;achat du client.
      </p>

      <h2>2. Définitions</h2>
      <ul>
        <li>
          <strong>Service</strong> : le logiciel Reffo, accessible en ligne, permettant de gérer un
          réseau d&apos;apporteurs d&apos;affaires.
        </li>
        <li>
          <strong>Client</strong> : l&apos;entreprise qui crée une organisation sur le Service.
        </li>
        <li>
          <strong>Membres</strong> : les personnes que le Client invite dans son organisation.
        </li>
        <li>
          <strong>Apporteur</strong> : la personne, physique ou morale, qui recommande des prospects
          au Client via le Service.
        </li>
        <li>
          <strong>Données Client</strong> : toutes les données saisies ou importées dans
          l&apos;organisation du Client, par lui, ses Membres ou ses Apporteurs.
        </li>
      </ul>

      <h2>3. Description du Service et rôle de l&apos;Éditeur</h2>
      <p>
        Le Service permet notamment de recevoir et suivre des recommandations, de définir des
        barèmes de commission, de faire signer des contrats d&apos;apport en ligne, de calculer les
        commissions, d&apos;éditer des relevés et, en option, de faire verser les commissions aux
        Apporteurs.
      </p>
      <p>
        L&apos;Éditeur fournit un outil technique. Il n&apos;est pas partie à la relation entre le
        Client et ses Apporteurs, n&apos;agit pas comme intermédiaire, courtier ou mandataire, et ne
        fournit aucun conseil juridique, fiscal ou réglementaire. Les modèles de contrat proposés
        sont fournis à titre indicatif : le Client reste seul responsable de leur contenu et de leur
        adéquation à sa situation.
      </p>

      <h2>4. Compte et accès</h2>
      <p>
        Le Client fournit des informations exactes et les tient à jour. Il garde ses identifiants
        confidentiels et répond des actions réalisées par ses Membres et depuis son organisation. Il
        prévient sans délai l&apos;Éditeur de toute utilisation non autorisée à {mail}.
      </p>

      <h2>5. Prix</h2>
      <p>
        L&apos;abonnement est facturé par organisation, avec un nombre illimité de Membres et
        d&apos;Apporteurs, au prix de {site.price.monthly} € HT par mois ou {site.price.yearly} € HT
        par an. Les prix applicables sont ceux affichés sur la page{" "}
        <Link href="/tarifs">Tarifs</Link> au jour de la souscription. Tous les prix sont hors taxes
        ; la TVA est appliquée en sus au taux en vigueur.
      </p>
      <p>
        L&apos;Éditeur peut modifier ses prix en prévenant le Client au moins 30 jours à
        l&apos;avance. Le nouveau prix s&apos;applique à partir du renouvellement suivant ; le
        Client qui le refuse peut résilier avant cette date.
      </p>
      <p>
        <strong>Période gratuite.</strong> L&apos;Éditeur peut accorder, sur invitation, un accès
        gratuit d&apos;une durée déterminée. Pendant cette période, le paiement des commissions via
        Reffo n&apos;est pas disponible. À son terme, l&apos;organisation passe en lecture seule
        jusqu&apos;à la souscription d&apos;un abonnement : les données restent consultables mais ne
        peuvent plus être modifiées.
      </p>

      <h2>6. Facturation et paiement</h2>
      <p>
        L&apos;abonnement est payable d&apos;avance, au début de chaque période, par carte bancaire
        ou prélèvement SEPA, via Stripe. Les factures sont émises électroniquement et accessibles
        depuis l&apos;application.
      </p>
      <p>
        En cas de retard de paiement, des pénalités égales à trois fois le taux d&apos;intérêt légal
        sont exigibles de plein droit, ainsi qu&apos;une indemnité forfaitaire pour frais de
        recouvrement de 40 € (article L441-10 du Code de commerce). Après un rappel par e-mail resté
        sans effet pendant 8 jours, l&apos;Éditeur peut passer l&apos;organisation en lecture seule
        jusqu&apos;à régularisation.
      </p>

      <h2>7. Durée, renouvellement et résiliation</h2>
      <ul>
        <li>
          <strong>Abonnement mensuel</strong> : sans engagement, renouvelé automatiquement chaque
          mois. Il peut être résilié à tout moment depuis l&apos;application ; la résiliation prend
          effet à la fin du mois en cours.
        </li>
        <li>
          <strong>Abonnement annuel</strong> : engagement de 12 mois, renouvelé automatiquement pour
          12 mois. Il peut être résilié à tout moment avant la date de renouvellement ; la
          résiliation prend effet à la fin de l&apos;année en cours. L&apos;année entamée reste due
          et n&apos;est pas remboursée, le Client conservant l&apos;accès jusqu&apos;à son terme.
        </li>
      </ul>
      <p>
        En cas de manquement grave de l&apos;une des parties, non corrigé dans les 15 jours suivant
        une mise en demeure, l&apos;autre partie peut résilier le contrat. L&apos;Éditeur peut
        suspendre immédiatement l&apos;accès en cas d&apos;utilisation frauduleuse ou illicite du
        Service, ou d&apos;atteinte à sa sécurité.
      </p>

      <h2>8. Paiement des commissions via Reffo (option)</h2>
      <p>
        Le Client peut payer lui-même ses Apporteurs, sans frais, ou confier le versement des
        commissions à Reffo. Dans ce second cas :
      </p>
      <ul>
        <li>
          le Client signe un mandat de prélèvement SEPA. À la date mensuelle qu&apos;il choisit, le
          total des commissions devenues dues et des frais de service est prélevé, puis chaque
          Apporteur reçoit sa part ;
        </li>
        <li>
          les frais de service sont de 1 % du montant versé, avec un minimum de 3,50 € HT par
          Apporteur payé et par mois ;
        </li>
        <li>
          les opérations de paiement sont exécutées par Stripe, établissement de paiement agréé. Le
          Client accepte les conditions de Stripe. L&apos;Éditeur n&apos;est pas un établissement de
          paiement et ne détient pas les fonds ;
        </li>
        <li>
          le Client reste seul débiteur des commissions envers ses Apporteurs. Les montants sont
          calculés à partir des barèmes et des affaires qu&apos;il a validés ; il lui appartient de
          les vérifier ;
        </li>
        <li>
          en cas de rejet du prélèvement, les versements correspondants ne sont pas effectués et les
          frais bancaires de rejet peuvent être refacturés au Client ;
        </li>
        <li>
          l&apos;Éditeur ne répond pas des délais ou refus imputables à Stripe, aux banques ou à la
          vérification d&apos;identité des Apporteurs.
        </li>
      </ul>

      <h2>9. Obligations du Client</h2>
      <p>Le Client s&apos;engage à :</p>
      <ul>
        <li>utiliser le Service conformément à la loi et aux présentes CGV ;</li>
        <li>
          respecter la réglementation applicable à son activité et à sa relation avec les
          Apporteurs, en particulier dans les secteurs réglementés (assurance, crédit, services
          financiers, immobilier). Il lui appartient notamment de vérifier que ses Apporteurs
          disposent des statuts, immatriculations ou habilitations requis (par exemple
          l&apos;immatriculation à l&apos;ORIAS) ;
        </li>
        <li>
          remplir ses obligations comptables, fiscales et sociales liées aux commissions versées ;
        </li>
        <li>
          disposer des droits nécessaires sur les Données Client et veiller à ce que les prospects
          aient été informés et aient accepté d&apos;être contactés ;
        </li>
        <li>
          ne pas tenter de porter atteinte à la sécurité du Service, ni d&apos;en extraire ou
          reproduire le logiciel.
        </li>
      </ul>

      <h2>10. Données personnelles</h2>
      <p>
        Pour les Données Client, l&apos;Éditeur agit en qualité de sous-traitant du Client, dans les
        conditions de l&apos;
        <Link href={LEGAL_PATHS.dataProcessing}>accord de traitement des données</Link>, qui fait
        partie intégrante des CGV. Pour les données nécessaires à la gestion du compte et à la
        facturation, l&apos;Éditeur est responsable du traitement, comme décrit dans la{" "}
        <Link href={LEGAL_PATHS.privacy}>politique de confidentialité</Link>.
      </p>

      <h2>11. Disponibilité et support</h2>
      <p>
        L&apos;Éditeur met en œuvre les moyens raisonnables pour assurer l&apos;accès au Service 24
        h/24 et 7 j/7, sans garantie de disponibilité continue. Le Service peut être interrompu pour
        maintenance, si possible en dehors des heures ouvrées. Le support est assuré par e-mail à{" "}
        {mail}, les jours ouvrés.
      </p>
      <p>
        L&apos;Éditeur peut faire évoluer le Service. Il n&apos;en supprime pas une fonctionnalité
        essentielle en cours d&apos;abonnement sans en prévenir le Client au moins 30 jours à
        l&apos;avance.
      </p>

      <h2>12. Responsabilité</h2>
      <p>L&apos;Éditeur est tenu d&apos;une obligation de moyens. Il ne répond pas :</p>
      <ul>
        <li>du contenu saisi par le Client, ses Membres ou ses Apporteurs ;</li>
        <li>
          des litiges entre le Client et ses Apporteurs ou ses prospects, notamment sur
          l&apos;existence, le montant ou le paiement d&apos;une commission ;
        </li>
        <li>
          des services tiers utilisés par le Client, comme son CRM ou son prestataire de paiement ;
        </li>
        <li>
          des dommages indirects, tels que la perte de chiffre d&apos;affaires, de clientèle, de
          chance ou d&apos;image.
        </li>
      </ul>
      <p>
        Toutes causes confondues, la responsabilité de l&apos;Éditeur est limitée aux sommes payées
        par le Client au titre de l&apos;abonnement au cours des 12 mois précédant le fait
        générateur. Ces limitations ne s&apos;appliquent pas en cas de faute lourde ou dolosive.
      </p>

      <h2>13. Propriété intellectuelle</h2>
      <p>
        L&apos;Éditeur reste propriétaire du Service, du logiciel et de la marque Reffo. Il accorde
        au Client, pour la durée de l&apos;abonnement, un droit d&apos;utilisation personnel, non
        exclusif et non cessible.
      </p>
      <p>
        Le Client reste propriétaire des Données Client. Il autorise l&apos;Éditeur à les héberger
        et à les traiter dans la seule mesure nécessaire à la fourniture du Service. Les suggestions
        d&apos;amélioration transmises par le Client peuvent être librement utilisées par
        l&apos;Éditeur.
      </p>

      <h2>14. Réversibilité et sort des données</h2>
      <p>
        Pendant toute la durée de l&apos;abonnement et pendant {legal.exportWindowDays} jours après
        sa fin, le Client peut consulter ses données dans l&apos;application et obtenir, sur simple
        demande à {mail}, un export complet dans un format structuré et couramment utilisé. Passé ce
        délai, les Données Client sont supprimées, à l&apos;exception de celles que l&apos;Éditeur
        doit conserver en vertu de la loi : pièces comptables et de facturation pendant 10 ans,
        éléments de preuve de la relation contractuelle pendant 5 ans.
      </p>

      <h2>15. Confidentialité</h2>
      <p>
        Chaque partie garde confidentielles les informations non publiques reçues de l&apos;autre
        partie pendant la durée du contrat et 3 ans après sa fin.
      </p>

      <h2>16. Référence commerciale</h2>
      <p>
        Sauf opposition du Client adressée à {mail}, l&apos;Éditeur peut citer le nom et le logo du
        Client comme référence commerciale.
      </p>

      <h2>17. Force majeure</h2>
      <p>
        Aucune partie n&apos;est responsable d&apos;un manquement causé par un événement de force
        majeure au sens de l&apos;article 1218 du Code civil.
      </p>

      <h2>18. Modification des CGV</h2>
      <p>
        L&apos;Éditeur peut modifier les CGV. Le Client est informé par e-mail ou dans
        l&apos;application au moins 30 jours avant leur entrée en vigueur. S&apos;il refuse les
        nouvelles conditions, il peut résilier son abonnement avant cette date sans frais ; à
        défaut, elles s&apos;appliquent.
      </p>

      <h2>19. Droit applicable et litiges</h2>
      <p>
        Les CGV sont soumises au droit français. En cas de litige, les parties recherchent
        d&apos;abord une solution amiable pendant 30 jours à compter de sa notification écrite. À
        défaut, le litige est porté devant le tribunal de commerce dans le ressort duquel se trouve
        le siège social de l&apos;Éditeur, y compris en cas de référé ou de pluralité de défendeurs.
      </p>
    </LegalPage>
  );
}
