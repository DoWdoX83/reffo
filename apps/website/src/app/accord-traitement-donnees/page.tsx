import Link from "next/link";
import { LegalPage, SubprocessorsTable } from "@/components/legal-page";
import { LEGAL_PATHS, legal } from "@/lib/legal";
import { pageMetadata } from "@/lib/seo";

const PATH = LEGAL_PATHS.dataProcessing;

export const metadata = pageMetadata({
  title: "Accord de traitement des données (DPA)",
  description:
    "Accord de sous-traitance RGPD (article 28) entre Reffo et ses entreprises clientes : données traitées, sécurité, sous-traitants, transferts et droits.",
  path: PATH,
});

const mail = <a href={`mailto:${legal.email}`}>{legal.email}</a>;

export default function DataProcessingPage() {
  return (
    <LegalPage path={PATH} title="Accord de traitement des données" crumb="Accord de traitement">
      <p>
        Le présent accord fait partie intégrante des{" "}
        <Link href={LEGAL_PATHS.companyTerms}>conditions générales de vente</Link> (les « CGV »)
        conclues entre {legal.company}, qui exploite la marque Reffo (le « Sous-traitant »), et
        l&apos;entreprise cliente (le « Client »). Il précise les conditions dans lesquelles le
        Sous-traitant traite des données personnelles pour le compte du Client, conformément à
        l&apos;article 28 du règlement (UE) 2016/679 (le « RGPD »). Il est accepté en même temps que
        les CGV.
      </p>

      <h2>1. Rôles des parties</h2>
      <p>
        Le Client est responsable du traitement des données personnelles contenues dans son
        organisation (les « Données Client »). Le Sous-traitant les traite uniquement pour fournir
        le Service, pour le compte et sur instruction du Client.
      </p>

      <h2>2. Description du traitement</h2>
      <table>
        <tbody>
          <tr>
            <th>Objet</th>
            <td>
              Gestion d&apos;un réseau d&apos;apporteurs d&apos;affaires : réception et suivi des
              recommandations, contrats d&apos;apport et signature électronique, calcul des
              commissions, relevés, paiement des commissions si l&apos;option est activée,
              notifications et envoi vers le CRM du Client s&apos;il l&apos;a configuré.
            </td>
          </tr>
          <tr>
            <th>Personnes concernées</th>
            <td>
              Membres de l&apos;organisation du Client, apporteurs d&apos;affaires, prospects
              recommandés.
            </td>
          </tr>
          <tr>
            <th>Catégories de données</th>
            <td>
              Identité, coordonnées professionnelles, société, informations sur l&apos;affaire,
              montants et commissions, coordonnées bancaires des apporteurs, contrats signés et
              preuves de signature, journal d&apos;activité. Aucune donnée sensible n&apos;est
              attendue.
            </td>
          </tr>
          <tr>
            <th>Opérations</th>
            <td>
              Collecte, enregistrement, organisation, stockage, consultation, transmission,
              rapprochement, suppression.
            </td>
          </tr>
          <tr>
            <th>Durée</th>
            <td>
              Durée des CGV, puis {legal.exportWindowDays} jours pour permettre l&apos;export, sous
              réserve des durées légales d&apos;archivage (article 7).
            </td>
          </tr>
        </tbody>
      </table>

      <h2>3. Instructions du Client</h2>
      <p>
        Les CGV, le présent accord et les réglages effectués par le Client dans le Service
        (invitations, droits des membres, barèmes, intégrations, mode de paiement des commissions)
        constituent ses instructions documentées. Le Sous-traitant informe le Client si une
        instruction lui paraît contraire à la réglementation. Il ne traite pas les Données Client
        pour ses propres finalités et ne les vend pas.
      </p>

      <h2>4. Obligations du Sous-traitant</h2>
      <ul>
        <li>
          <strong>Confidentialité</strong> : seules les personnes habilitées, soumises à une
          obligation de confidentialité, accèdent aux Données Client, et uniquement lorsque cela est
          nécessaire (support, maintenance, sécurité).
        </li>
        <li>
          <strong>Sécurité</strong> : le Sous-traitant met en œuvre des mesures techniques et
          organisationnelles adaptées (article 32 du RGPD), notamment :
          <ul>
            <li>chiffrement des échanges (HTTPS/TLS) et chiffrement des données au repos ;</li>
            <li>isolation des données de chaque organisation au niveau de la base de données ;</li>
            <li>contrôle des accès selon les rôles définis par le Client ;</li>
            <li>
              authentification à deux facteurs obligatoire pour les accès d&apos;administration ;
            </li>
            <li>chiffrement des secrets d&apos;intégration (jetons d&apos;accès CRM) ;</li>
            <li>journalisation des actions sensibles ;</li>
            <li>sauvegardes régulières assurées par l&apos;hébergeur de la base de données.</li>
          </ul>
        </li>
        <li>
          <strong>Droits des personnes</strong> : le Sous-traitant aide le Client à répondre aux
          demandes d&apos;exercice de droits. S&apos;il reçoit directement une telle demande, il la
          transmet au Client sans délai.
        </li>
        <li>
          <strong>Violation de données</strong> : le Sous-traitant notifie au Client toute violation
          de données personnelles dans les meilleurs délais, et au plus tard 48 heures après en
          avoir pris connaissance, avec les informations disponibles pour lui permettre de remplir
          ses propres obligations.
        </li>
        <li>
          <strong>Assistance</strong> : le Sous-traitant aide le Client, dans la mesure du
          raisonnable, pour ses analyses d&apos;impact et ses échanges avec la CNIL.
        </li>
      </ul>

      <h2>5. Sous-traitants ultérieurs</h2>
      <p>
        Le Client autorise le Sous-traitant à faire appel aux sous-traitants ultérieurs suivants :
      </p>
      <SubprocessorsTable />
      <p>
        Le Sous-traitant leur impose des obligations de protection des données équivalentes à celles
        du présent accord. Il informe le Client par e-mail de tout ajout ou remplacement au moins 30
        jours à l&apos;avance. Le Client peut s&apos;y opposer pour un motif légitime ; s&apos;il
        n&apos;est pas trouvé de solution, il peut résilier son abonnement sans frais avant
        l&apos;entrée en vigueur du changement.
      </p>

      <h2>6. Transferts hors de l&apos;Union européenne</h2>
      <p>
        Les Données Client sont hébergées dans l&apos;Union européenne (Irlande). Lorsqu&apos;un
        sous-traitant ultérieur est susceptible d&apos;y accéder depuis un pays tiers, le transfert
        est encadré par une décision d&apos;adéquation, notamment le Data Privacy Framework
        UE–États-Unis, ou à défaut par les clauses contractuelles types de la Commission européenne.
      </p>

      <h2>7. Fin du traitement</h2>
      <p>
        À la fin des CGV, le Client peut obtenir un export complet de ses données, sur demande à{" "}
        {mail}, pendant {legal.exportWindowDays} jours. Le Sous-traitant supprime ensuite les
        Données Client, y compris leurs copies, sauf lorsque le droit de l&apos;Union ou le droit
        français impose leur conservation (pièces comptables : 10 ans ; preuves de la relation
        contractuelle et des signatures : 5 ans). Les sauvegardes sont écrasées selon leur cycle
        normal de rotation.
      </p>

      <h2>8. Audit</h2>
      <p>
        Le Sous-traitant met à la disposition du Client les informations nécessaires pour démontrer
        le respect du présent accord. Le Client peut réaliser un audit, à ses frais, une fois par
        an, moyennant un préavis de 30 jours, par lui-même ou par un auditeur tenu au secret
        professionnel et non concurrent du Sous-traitant. L&apos;audit ne doit pas perturber le
        fonctionnement du Service ni porter atteinte à la sécurité ou aux données des autres
        clients.
      </p>

      <h2>9. Obligations du Client</h2>
      <p>
        Le Client garantit disposer d&apos;une base légale pour les traitements qu&apos;il confie au
        Sous-traitant et informer les personnes concernées, notamment ses apporteurs et, par leur
        intermédiaire, les prospects recommandés. Il veille à ne pas saisir de données inutiles ou
        sensibles dans le Service.
      </p>

      <h2>10. Contact</h2>
      <p>Pour toute question relative au présent accord : {mail}.</p>
    </LegalPage>
  );
}
