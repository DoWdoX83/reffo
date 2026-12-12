import Link from "next/link";
import { Callout, KeyTakeaways } from "@/components/prose";

export default function ApporteurDefinition() {
  return (
    <>
      <p>
        Un client satisfait qui vous recommande à un confrère, un partenaire qui vous présente un
        prospect, un ancien collaborateur qui pense à vous : la recommandation reste l&apos;un des
        canaux d&apos;acquisition les plus efficaces en B2B. Quand cette recommandation est
        rémunérée, on parle d&apos;<strong>apporteur d&apos;affaires</strong>. Voici ce que recouvre
        ce rôle, comment il fonctionne et comment l&apos;encadrer.
      </p>

      <KeyTakeaways
        items={[
          "L'apporteur d'affaires met en relation une entreprise et un futur client, contre une commission.",
          "Il reste indépendant : il ne négocie pas et ne signe pas au nom de l'entreprise.",
          "Aucun statut spécifique n'existe, mais un contrat écrit est vivement recommandé.",
          "Sa rémunération est libre : pourcentage, montant fixe ou paliers.",
        ]}
      />

      <h2 id="definition">Définition de l&apos;apporteur d&apos;affaires</h2>
      <p>
        L&apos;apporteur d&apos;affaires est une personne, physique ou morale, qui{" "}
        <strong>met en relation</strong> une entreprise avec un client potentiel, en échange
        d&apos;une rémunération si cette mise en relation aboutit. Son intervention s&apos;arrête là
        : une fois le contact transmis, c&apos;est l&apos;entreprise qui mène la discussion
        commerciale, négocie et conclut.
      </p>
      <p>
        On parle aussi d&apos;<em>apport d&apos;affaires</em>, de <em>prescripteur</em>, de{" "}
        <em>partenaire apporteur</em> ou, dans un cadre plus informel, de <em>parrainage B2B</em>.
        Le principe est le même : rémunérer une recommandation qui débouche sur une affaire signée.
      </p>

      <h2 id="role">Ce que fait (et ne fait pas) un apporteur</h2>
      <p>Le rôle de l&apos;apporteur est volontairement limité. Il :</p>
      <ul>
        <li>repère un besoin chez une personne ou une entreprise de son entourage ;</li>
        <li>obtient son accord pour être recontactée ;</li>
        <li>transmet ses coordonnées et le contexte à l&apos;entreprise ;</li>
        <li>perçoit une commission si l&apos;affaire est signée (et souvent payée).</li>
      </ul>
      <p>
        En revanche, il ne <strong>négocie pas</strong> les conditions, ne <strong>signe pas</strong>{" "}
        au nom de l&apos;entreprise et n&apos;est soumis à <strong>aucun lien de subordination</strong> : pas d&apos;horaires, pas d&apos;objectifs imposés, pas de directives sur sa façon de
        travailler. C&apos;est ce qui le distingue d&apos;un commercial salarié ou d&apos;un agent
        commercial.
      </p>

      <h2 id="differences">Apporteur, agent commercial, VRP : les différences</h2>
      <table>
        <thead>
          <tr>
            <th>Critère</th>
            <th>Apporteur d&apos;affaires</th>
            <th>Agent commercial</th>
            <th>VRP / commercial salarié</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>Mission</td>
            <td>Mise en relation ponctuelle</td>
            <td>Négocie, voire conclut, au nom de l&apos;entreprise</td>
            <td>Prospecte et vend pour l&apos;employeur</td>
          </tr>
          <tr>
            <td>Lien juridique</td>
            <td>Contrat d&apos;apport (droit commun)</td>
            <td>Mandat permanent (Code de commerce)</td>
            <td>Contrat de travail</td>
          </tr>
          <tr>
            <td>Indépendance</td>
            <td>Totale</td>
            <td>Indépendant, mais mandataire</td>
            <td>Subordonné à l&apos;employeur</td>
          </tr>
          <tr>
            <td>Rémunération</td>
            <td>Commission libre</td>
            <td>Commission, indemnité de fin de contrat</td>
            <td>Salaire, souvent avec variable</td>
          </tr>
        </tbody>
      </table>
      <p>
        La frontière compte : si un apporteur négocie régulièrement au nom de l&apos;entreprise ou
        reçoit des directives précises, la relation peut être <strong>requalifiée</strong> en agent
        commercial (avec une indemnité de fin de contrat à la clé) voire en contrat de travail. Nous
        détaillons ce risque dans notre{" "}
        <Link href="/guides/contrat-apporteur-affaires">guide du contrat d&apos;apporteur</Link>.
      </p>

      <h2 id="remuneration">Comment est rémunéré un apporteur d&apos;affaires ?</h2>
      <p>
        La rémunération est librement fixée entre les parties. Trois formules dominent :
      </p>
      <ul>
        <li>
          <strong>un pourcentage</strong> du montant hors taxes signé avec le client, parfois
          encadré par un minimum et un maximum ;
        </li>
        <li>
          <strong>un montant fixe</strong> par affaire signée, simple à comprendre et à budgéter ;
        </li>
        <li>
          <strong>un barème par paliers</strong>, qui augmente le taux à mesure que l&apos;apporteur
          signe davantage d&apos;affaires ou génère davantage de chiffre d&apos;affaires.
        </li>
      </ul>
      <p>
        Le contrat doit aussi préciser le <strong>fait générateur</strong> (signature du client,
        encaissement) et le <strong>délai de paiement</strong>. Pour comparer les formules sur vos
        propres chiffres, utilisez notre{" "}
        <Link href="/outils/calculateur-commission-apporteur">
          calculateur de commission d&apos;apporteur
        </Link>
        , et consultez le guide{" "}
        <Link href="/guides/commission-apporteur-affaires">
          pour calculer et fixer la commission
        </Link>
        .
      </p>

      <h2 id="cadre">Le cadre juridique</h2>
      <p>
        L&apos;apport d&apos;affaires n&apos;a pas de statut propre dans la loi française : il relève
        du droit commun des contrats. Cette souplesse est un avantage, mais elle impose de bien
        rédiger le contrat, car c&apos;est lui qui fera foi en cas de désaccord sur une commission.
      </p>
      <p>
        Côté apporteur, les obligations dépendent de sa situation : un particulier qui recommande
        occasionnellement déclare ses commissions dans ses revenus, alors qu&apos;une activité
        habituelle impose une immatriculation. Côté entreprise, les commissions versées doivent être
        déclarées au-delà d&apos;un certain montant. Tout est détaillé dans notre guide{" "}
        <Link href="/guides/statut-fiscalite-apporteur-affaires">
          statut et fiscalité de l&apos;apporteur
        </Link>
        .
      </p>
      <Callout tone="warning" title="Secteurs réglementés">
        Assurance, crédit, immobilier, professions ordinales : certains secteurs encadrent
        strictement la rémunération des intermédiaires. Vérifiez les règles applicables à votre
        activité avant de lancer un programme d&apos;apporteurs.
      </Callout>

      <h2 id="avantages">Pourquoi travailler avec des apporteurs ?</h2>
      <ul>
        <li>
          <strong>Un coût d&apos;acquisition maîtrisé</strong> : vous ne payez que les affaires
          signées, jamais les contacts sans suite.
        </li>
        <li>
          <strong>Des prospects plus chauds</strong> : un contact recommandé par une personne de
          confiance se convertit généralement bien mieux qu&apos;un prospect froid.
        </li>
        <li>
          <strong>Une force commerciale élastique</strong> : vous étendez votre présence sans
          recruter, sur des territoires ou des secteurs que vous ne couvrez pas.
        </li>
        <li>
          <strong>Une relation renforcée</strong> avec vos clients et partenaires, qui deviennent
          acteurs de votre croissance.
        </li>
      </ul>

      <h2 id="structurer">Structurer son réseau d&apos;apporteurs</h2>
      <p>
        Avec deux ou trois apporteurs, un tableur suffit. Au-delà, les mêmes questions reviennent :
        qui a apporté quelle affaire ? La commission est-elle due ? A-t-on bien payé tout le monde
        ce mois-ci ? Un outil dédié comme Reffo répond à ces questions :{" "}
        <Link href="/fonctionnalites/suivi-des-affaires">suivi des affaires</Link>,{" "}
        <Link href="/fonctionnalites/commissions-apporteurs">calcul automatique des commissions</Link>,{" "}
        <Link href="/fonctionnalites/contrat-apporteur-affaires">contrat signé en ligne</Link> et{" "}
        <Link href="/fonctionnalites/paiement-commissions">paiement mensuel</Link>.
      </p>
      <p>
        Pour aller plus loin sur le recrutement et l&apos;animation, lisez notre méthode pour{" "}
        <Link href="/guides/developper-reseau-apporteurs">
          développer un réseau d&apos;apporteurs qui rapporte
        </Link>
        .
      </p>
    </>
  );
}
