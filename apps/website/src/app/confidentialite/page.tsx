import Link from "next/link";
import { LegalPage, SubprocessorsTable } from "@/components/legal-page";
import { LEGAL_PATHS, legal } from "@/lib/legal";
import { pageMetadata } from "@/lib/seo";

const PATH = LEGAL_PATHS.privacy;

export const metadata = pageMetadata({
  title: "Politique de confidentialité",
  description:
    "Comment Reffo traite les données personnelles des visiteurs du site, des entreprises clientes, des apporteurs d'affaires et des prospects, et quels cookies sont utilisés.",
  path: PATH,
});

const mail = <a href={`mailto:${legal.email}`}>{legal.email}</a>;

export default function PrivacyPage() {
  return (
    <LegalPage path={PATH} title="Politique de confidentialité" crumb="Confidentialité">
      <p>
        Cette politique explique comment {legal.company}, qui exploite la marque Reffo, traite les
        données personnelles des visiteurs du site, des utilisateurs de la plateforme (entreprises
        et apporteurs d&apos;affaires) et des prospects recommandés via la plateforme.
      </p>

      <h2>Responsable du traitement</h2>
      <p>
        {legal.company}, {legal.form}, {legal.rcs}, dont le siège social est situé à {legal.city}.
        Pour toute question relative à vos données : {mail}.
      </p>
      <p>Deux situations sont à distinguer :</p>
      <ul>
        <li>
          <strong>{legal.company} est responsable du traitement</strong> pour les données des
          visiteurs du site, la gestion des comptes, la facturation, la sécurité de la plateforme et
          la relation commerciale.
        </li>
        <li>
          <strong>{legal.company} agit comme sous-traitant</strong> pour les données que chaque
          entreprise cliente gère dans son espace : ses apporteurs, les affaires et prospects qui
          lui sont recommandés, ses contrats et ses commissions. L&apos;entreprise cliente en est
          alors responsable du traitement. Ce traitement est encadré par l&apos;
          <Link href={LEGAL_PATHS.dataProcessing}>accord de traitement des données</Link>.
        </li>
      </ul>

      <h2>Données traitées, finalités et durées de conservation</h2>
      <table>
        <thead>
          <tr>
            <th>Finalité</th>
            <th>Données</th>
            <th>Base légale</th>
            <th>Conservation</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>Sécurité du site et de la plateforme</td>
            <td>Adresse IP, date, page consultée, navigateur</td>
            <td>Intérêt légitime</td>
            <td>12 mois maximum</td>
          </tr>
          <tr>
            <td>Création et gestion du compte</td>
            <td>
              Nom, e-mail, mot de passe (stocké sous forme hachée, jamais en clair), rôle,
              préférences
            </td>
            <td>Exécution du contrat</td>
            <td>
              Durée du compte, puis {legal.exportWindowDays} jours après sa fermeture ou la
              résiliation
            </td>
          </tr>
          <tr>
            <td>Preuve de l&apos;acceptation des conditions</td>
            <td>Version des conditions acceptées, date</td>
            <td>Intérêt légitime (preuve)</td>
            <td>5 ans après la fin de la relation</td>
          </tr>
          <tr>
            <td>Fourniture du service</td>
            <td>
              Affaires, prospects, contrats signés et preuves de signature (identité, e-mail,
              adresse IP, navigateur, horodatage), barèmes, commissions, relevés, notifications,
              journal d&apos;activité
            </td>
            <td>Exécution du contrat</td>
            <td>
              Durée du compte, puis archivage 5 ans après la fin de la relation à titre de preuve
            </td>
          </tr>
          <tr>
            <td>Facturation de l&apos;abonnement</td>
            <td>
              Dénomination, adresse et TVA de facturation, historique des paiements. Les numéros de
              carte et IBAN sont traités par Stripe : seuls les 4 derniers chiffres sont conservés
              par Reffo.
            </td>
            <td>Exécution du contrat, obligation légale</td>
            <td>10 ans (pièces comptables)</td>
          </tr>
          <tr>
            <td>Paiement des commissions aux apporteurs</td>
            <td>
              Identité, coordonnées bancaires ou relevé d&apos;identité bancaire, montants versés.
              La vérification d&apos;identité est réalisée par Stripe.
            </td>
            <td>Exécution du contrat, obligation légale</td>
            <td>10 ans (pièces comptables)</td>
          </tr>
          <tr>
            <td>E-mails de service</td>
            <td>E-mail, nom, contenu de la notification</td>
            <td>Exécution du contrat</td>
            <td>Durée du compte</td>
          </tr>
          <tr>
            <td>Support et contact</td>
            <td>Nom, e-mail, contenu des échanges</td>
            <td>Intérêt légitime</td>
            <td>3 ans après le dernier échange</td>
          </tr>
        </tbody>
      </table>
      <p>
        À l&apos;issue de ces durées, les données sont supprimées ou anonymisées de manière
        irréversible.
      </p>

      <h2>Données des prospects</h2>
      <p>
        Lorsqu&apos;un apporteur d&apos;affaires recommande un prospect, il transmet ses coordonnées
        (nom, société, e-mail, téléphone) et des informations sur son besoin à l&apos;entreprise
        concernée. Ces données ne sont accessibles qu&apos;à cette entreprise et à l&apos;apporteur
        qui les a transmises. L&apos;apporteur s&apos;engage à avoir obtenu l&apos;accord du
        prospect avant de le recommander.
      </p>
      <p>
        L&apos;entreprise destinataire est responsable de ce traitement. Un prospect peut exercer
        ses droits auprès d&apos;elle, ou nous écrire à {mail} : nous transmettrons sa demande à
        l&apos;entreprise concernée.
      </p>

      <h2>Prospection commerciale de Reffo</h2>
      <p>
        Pour présenter Reffo à des cabinets de courtage en assurance et en crédit, nous traitons des
        données professionnelles publiques : informations des registres officiels (dénomination,
        SIREN, code d&apos;activité, tranche d&apos;effectif, adresse du siège, via l&apos;API
        Recherche d&apos;entreprises de l&apos;État) et contenus publiés sur le site de
        l&apos;entreprise (activité, programme de partenaires, adresse e-mail professionnelle
        affichée publiquement). Nous ne consultons pas les réseaux sociaux et ne déduisons ni ne
        devinons aucune adresse e-mail. Les entreprises qui se sont opposées à la diffusion
        commerciale de leurs données dans le répertoire Sirene sont exclues.
      </p>
      <p>
        Base légale : notre intérêt légitime à faire connaître un service en lien avec
        l&apos;activité professionnelle du destinataire. Un outil d&apos;intelligence artificielle
        (Groq) aide à analyser la pertinence et à rédiger un premier message ; la décision de
        contacter repose sur des règles fixes et peut être revue par une personne. Un seul e-mail
        est envoyé par entreprise, sans relance, sans pixel de suivi. Le lien vers notre site
        contient un identifiant aléatoire propre au message : il nous permet de savoir si le site a
        été visité depuis ce message (nombre et dates des visites). Il est retiré de l&apos;adresse
        dès l&apos;arrivée sur le site et n&apos;est transmis à aucun outil d&apos;analyse.
      </p>
      <p>
        Chaque message contient un lien de désinscription ; vous pouvez aussi répondre
        « STOP » ou écrire à {mail}. Votre opposition est enregistrée immédiatement et conservée
        sous forme d&apos;empreinte irréversible, uniquement pour ne plus vous contacter. Les
        données des entreprises non contactées sont supprimées au plus tard 6 mois après leur
        collecte, celles des entreprises contactées 3 ans après le dernier échange.
      </p>

      <h2>Destinataires</h2>
      <ul>
        <li>Les personnes habilitées de {legal.company}, dans la limite de leurs missions.</li>
        <li>
          Les membres de l&apos;organisation cliente, selon les droits définis par celle-ci, et les
          apporteurs pour les affaires qui les concernent.
        </li>
        <li>
          Le logiciel de gestion de la relation client (CRM) de l&apos;entreprise cliente, lorsque
          celle-ci a activé l&apos;intégration : les données sont alors envoyées à sa demande et
          sous sa responsabilité.
        </li>
        <li>Nos sous-traitants techniques, listés ci-dessous.</li>
        <li>Les autorités administratives ou judiciaires, lorsque la loi l&apos;impose.</li>
      </ul>
      <p>Nous ne vendons ni ne louons aucune donnée personnelle.</p>

      <h2>Sous-traitants</h2>
      <SubprocessorsTable />
      <p>
        Les données de la plateforme sont hébergées dans l&apos;Union européenne. Lorsqu&apos;un
        prestataire est susceptible d&apos;accéder à des données depuis les États-Unis, le transfert
        est encadré par le Data Privacy Framework UE–États-Unis et, à défaut, par les clauses
        contractuelles types de la Commission européenne.
      </p>

      <h2>Cookies</h2>
      <p>
        <strong>Site de présentation.</strong> Ce site ne dépose aucun cookie de mesure
        d&apos;audience, de publicité ou de réseau social.
      </p>
      <p>
        <strong>Applications Reffo.</strong> Les espaces entreprise et apporteur utilisent
        uniquement des cookies strictement nécessaires à leur fonctionnement : le cookie de session
        (nommé <code>reffo-company-auth</code> ou <code>reffo-partner-auth</code>) qui vous
        maintient connecté et sécurise votre accès. Ces cookies sont exemptés de consentement
        (article 82 de la loi Informatique et Libertés) et ne servent à aucun suivi.
      </p>
      <p>
        Les pages de paiement sont hébergées par Stripe, qui dépose ses propres cookies nécessaires
        à la sécurité des paiements et à la prévention de la fraude. Si nous ajoutons un jour des
        outils de mesure d&apos;audience, cette politique sera mise à jour et votre consentement
        sera demandé lorsque la loi l&apos;exige.
      </p>

      <h2>Sécurité</h2>
      <p>
        Les échanges sont chiffrés (HTTPS), les données de chaque organisation sont isolées les unes
        des autres, les accès sont limités selon les rôles, les secrets des intégrations sont
        chiffrés et les actions sensibles sont journalisées.
      </p>

      <h2>Vos droits</h2>
      <p>
        Vous disposez d&apos;un droit d&apos;accès, de rectification, d&apos;effacement, de
        limitation, d&apos;opposition et de portabilité de vos données, ainsi que du droit de
        définir des directives sur leur sort après votre décès. Pour les exercer, écrivez à {mail}.
        Nous répondons dans un délai d&apos;un mois. En cas de doute raisonnable sur votre identité,
        un justificatif pourra vous être demandé.
      </p>
      <p>
        Vous pouvez également introduire une réclamation auprès de la CNIL, 3 place de Fontenoy, TSA
        80715, 75334 Paris Cedex 07 (
        <a href="https://www.cnil.fr" rel="noreferrer">
          www.cnil.fr
        </a>
        ).
      </p>

      <h2>Modifications</h2>
      <p>
        Cette politique peut évoluer. En cas de changement important, les utilisateurs de la
        plateforme en sont informés par e-mail ou dans l&apos;application.
      </p>
    </LegalPage>
  );
}
