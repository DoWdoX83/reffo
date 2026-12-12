import Link from "next/link";
import { Callout, KeyTakeaways } from "@/components/prose";

export default function ContratApporteur() {
  return (
    <>
      <p>
        Une commission contestée, une affaire signée « grâce à » deux apporteurs, un partenariat
        qui s&apos;arrête alors que des affaires sont en cours : la plupart des litiges avec les
        apporteurs d&apos;affaires viennent d&apos;un contrat absent ou trop vague. Voici les
        clauses à prévoir pour un <strong>contrat d&apos;apporteur d&apos;affaires</strong> solide.
      </p>

      <KeyTakeaways
        items={[
          "Le contrat n'est pas obligatoire, mais il est la seule vraie protection en cas de litige.",
          "La clause de rémunération doit préciser l'assiette, le taux, le fait générateur et le délai de paiement.",
          "Une mission limitée à la mise en relation, sans subordination, évite la requalification.",
          "Un contrat signé électroniquement a la même valeur qu'un contrat papier.",
        ]}
      />

      <h2 id="pourquoi">Pourquoi formaliser un contrat ?</h2>
      <p>
        Juridiquement, un accord oral suffit. En pratique, il est presque impossible à prouver. Le
        contrat écrit permet de :
      </p>
      <ul>
        <li>fixer sans ambiguïté le montant et les conditions de la commission ;</li>
        <li>délimiter la mission pour rester dans le cadre de l&apos;apport d&apos;affaires ;</li>
        <li>traiter à l&apos;avance les cas difficiles : double apport, résiliation, impayés ;</li>
        <li>rassurer l&apos;apporteur, qui sait exactement ce qu&apos;il gagnera et quand.</li>
      </ul>

      <h2 id="clauses">Les clauses essentielles</h2>
      <h3>Les parties et l&apos;objet</h3>
      <p>
        Identité complète de l&apos;entreprise et de l&apos;apporteur (particulier ou société), puis
        description de la mission : <strong>présenter des clients potentiels</strong> pour tel type
        de produit ou service. Plus l&apos;objet est précis, moins il y aura de discussions sur ce
        qui donne droit à commission.
      </p>
      <h3>La preuve de l&apos;apport</h3>
      <p>
        Comment l&apos;apporteur transmet-il un prospect, et à partir de quand l&apos;affaire lui
        est-elle attribuée ? Que se passe-t-il si le prospect était déjà connu de l&apos;entreprise,
        ou si deux apporteurs présentent le même ? Une transmission horodatée, via une plateforme ou
        un formulaire, règle la question de l&apos;antériorité.
      </p>
      <h3>Le territoire et l&apos;exclusivité</h3>
      <p>
        L&apos;exclusivité est possible mais à utiliser avec parcimonie : elle rapproche
        l&apos;apporteur d&apos;un agent commercial. Dans la plupart des cas, un contrat non
        exclusif suffit.
      </p>
      <h3>La durée et la résiliation</h3>
      <p>
        Durée déterminée ou indéterminée, préavis de résiliation, et surtout{" "}
        <strong>sort des affaires en cours</strong> : une affaire présentée avant la fin du contrat
        mais signée après donne-t-elle droit à commission ? Pendant combien de temps ?
      </p>
      <h3>La confidentialité et les données personnelles</h3>
      <p>
        L&apos;apporteur transmet des données personnelles de prospects. Le contrat doit rappeler
        qu&apos;il a obtenu leur <strong>accord pour être recontactés</strong>, conformément au RGPD,
        et que les informations échangées restent confidentielles.
      </p>
      <h3>L&apos;indépendance de l&apos;apporteur</h3>
      <p>
        Une clause rappelant que l&apos;apporteur agit en toute indépendance, sans pouvoir de
        représentation ni de négociation, et qu&apos;il est seul responsable de ses obligations
        fiscales et sociales.
      </p>

      <h2 id="commission">La clause de rémunération, au cœur du contrat</h2>
      <p>C&apos;est la clause la plus importante. Elle doit répondre à cinq questions :</p>
      <ol>
        <li>
          <strong>Quelle formule ?</strong> Pourcentage, montant fixe ou barème par paliers.
        </li>
        <li>
          <strong>Sur quelle assiette ?</strong> En général, le montant hors taxes signé avec le
          client.
        </li>
        <li>
          <strong>Quel fait générateur ?</strong> La signature du client, ou son paiement effectif.
        </li>
        <li>
          <strong>Quel délai de paiement ?</strong> Par exemple, un versement mensuel des
          commissions devenues dues le mois précédent.
        </li>
        <li>
          <strong>Quelles limites ?</strong> Minimum ou plafond par affaire, sort des affaires
          annulées ou impayées.
        </li>
      </ol>
      <p>
        Pour choisir la bonne formule, consultez notre guide{" "}
        <Link href="/guides/commission-apporteur-affaires">
          sur le calcul de la commission d&apos;apporteur
        </Link>
        .
      </p>
      <Callout tone="tip" title="Un barème écrit = un barème calculé">
        Dans Reffo, le contrat est généré à partir du barème de commission qui sert ensuite au
        calcul automatique. Ce qui est signé est exactement ce qui sera payé, sans ressaisie.{" "}
        <Link href="/fonctionnalites/contrat-apporteur-affaires">Voir le contrat en ligne</Link>.
      </Callout>

      <h2 id="requalification">Éviter la requalification</h2>
      <p>
        Le nom donné au contrat ne compte pas : ce sont les conditions réelles de la relation que
        regarde un juge. Deux risques existent.
      </p>
      <ul>
        <li>
          <strong>Requalification en agent commercial</strong> : si l&apos;apporteur négocie de
          façon permanente au nom de l&apos;entreprise, il peut revendiquer ce statut et
          l&apos;indemnité de fin de contrat qui l&apos;accompagne.
        </li>
        <li>
          <strong>Requalification en contrat de travail</strong> : si l&apos;entreprise lui impose
          des horaires, des objectifs, des directives et contrôle son activité, le lien de
          subordination est caractérisé.
        </li>
      </ul>
      <p>
        Pour l&apos;éviter : une mission limitée à la mise en relation, aucune directive sur la
        manière de travailler, pas d&apos;objectifs imposés, et une rémunération uniquement liée aux
        affaires apportées.
      </p>

      <h2 id="signature">Signer en ligne : est-ce valable ?</h2>
      <p>
        Oui. Le Code civil reconnaît à l&apos;écrit électronique la même force probante qu&apos;à
        l&apos;écrit papier, à condition de pouvoir identifier son auteur et de garantir
        l&apos;intégrité du document. Pour un contrat d&apos;apporteur, une signature électronique
        simple, horodatée et associée à un compte authentifié, est généralement suffisante.
      </p>
      <p>
        La signature en ligne a surtout un intérêt pratique : l&apos;apporteur signe depuis son
        téléphone en quelques secondes, et les deux parties retrouvent le document signé à tout
        moment.
      </p>

      <h2 id="checklist">Check-list avant signature</h2>
      <ul>
        <li>Les parties sont correctement identifiées (raison sociale, SIREN, adresse).</li>
        <li>L&apos;objet décrit précisément les affaires concernées.</li>
        <li>La transmission d&apos;un prospect et l&apos;antériorité sont définies.</li>
        <li>La formule, l&apos;assiette, le fait générateur et le délai de paiement sont écrits.</li>
        <li>Le sort des affaires en cours à la résiliation est prévu.</li>
        <li>L&apos;indépendance de l&apos;apporteur et la conformité RGPD sont rappelées.</li>
        <li>Les règles propres à votre secteur (assurance, immobilier, etc.) ont été vérifiées.</li>
      </ul>
      <Callout tone="info" title="Faites relire votre modèle">
        Ce guide donne des repères généraux. Pour un modèle adapté à votre activité, faites-le
        valider par un avocat ou votre expert-comptable, puis réutilisez-le pour tous vos
        apporteurs.
      </Callout>
    </>
  );
}
