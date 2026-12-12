import Link from "next/link";
import { Callout, KeyTakeaways } from "@/components/prose";

export default function CommissionApporteur() {
  return (
    <>
      <p>
        Trop basse, la commission ne motive personne. Trop haute, elle grignote votre marge. Mal
        définie, elle crée des tensions. Voici comment choisir la bonne formule, fixer un taux
        cohérent avec votre rentabilité et éviter les malentendus sur la{" "}
        <strong>commission d&apos;apporteur d&apos;affaires</strong>.
      </p>

      <KeyTakeaways
        items={[
          "Trois formules : pourcentage, montant fixe ou barème par paliers.",
          "Le taux se déduit de votre marge et du coût d'acquisition que vous acceptez de payer.",
          "En paliers, le mode rétroactif est plus généreux que le mode progressif.",
          "Verser la commission après l'encaissement du client protège votre trésorerie.",
        ]}
      />

      <h2 id="modes">Les trois façons de rémunérer un apporteur</h2>
      <h3>Le pourcentage du montant signé</h3>
      <p>
        La formule la plus répandue : l&apos;apporteur touche un pourcentage du montant hors taxes
        de l&apos;affaire. Elle aligne ses intérêts sur les vôtres, puisque plus l&apos;affaire est
        importante, plus il gagne. On l&apos;encadre souvent avec un <strong>minimum</strong>{" "}
        (pour que les petites affaires restent intéressantes) et un <strong>maximum</strong> (pour
        que les très grosses ne coûtent pas trop cher).
      </p>
      <blockquote>
        <p>
          Exemple : 10 % du montant HT, avec un minimum de 300 € et un maximum de 1 500 €. Une
          affaire de 8 000 € rapporte 800 € ; une affaire de 2 000 € rapporte 300 € (minimum) ; une
          affaire de 30 000 € rapporte 1 500 € (plafond).
        </p>
      </blockquote>
      <h3>Le montant fixe par affaire</h3>
      <p>
        Simple à comprendre et à budgéter : chaque affaire signée rapporte la même somme, par
        exemple 500 €. Idéal quand vos affaires ont des montants proches, ou quand vous voulez une
        règle facile à expliquer en une phrase.
      </p>
      <h3>Le barème par paliers</h3>
      <p>
        Le taux (ou le montant) augmente avec l&apos;activité de l&apos;apporteur sur une période :
        nombre d&apos;affaires signées ou chiffre d&apos;affaires généré. C&apos;est la formule la
        plus motivante pour vos meilleurs apporteurs. Le compteur peut être remis à zéro chaque
        mois, trimestre ou année, ou jamais.
      </p>

      <h2 id="paliers">Paliers progressifs ou rétroactifs : l&apos;exemple chiffré</h2>
      <p>
        Prenons un barème en trois paliers selon le nombre d&apos;affaires signées dans
        l&apos;année : 10 % pour les affaires 1 à 5, 12 % pour les affaires 6 à 10, 15 % à partir de
        la 11<sup>e</sup>. Un apporteur signe 12 affaires de 8 000 € HT.
      </p>
      <table>
        <thead>
          <tr>
            <th>Mode</th>
            <th>Calcul</th>
            <th>Commission totale</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>
              <strong>Progressif</strong>
            </td>
            <td>5 × 800 € + 5 × 960 € + 2 × 1 200 €</td>
            <td>11 200 €</td>
          </tr>
          <tr>
            <td>
              <strong>Rétroactif</strong>
            </td>
            <td>12 × 1 200 € (le taux de 15 % s&apos;applique à toutes les affaires)</td>
            <td>14 400 €</td>
          </tr>
        </tbody>
      </table>
      <p>
        En <strong>mode progressif</strong>, chaque affaire garde le taux du palier dans lequel elle
        tombe, comme un barème d&apos;impôt. En <strong>mode rétroactif</strong>, franchir un palier
        revalorise toutes les affaires de la période : c&apos;est plus généreux et très motivant en
        fin de période, mais plus coûteux et plus difficile à anticiper.
      </p>
      <Callout tone="tip" title="Testez sur vos propres chiffres">
        Notre{" "}
        <Link href="/outils/calculateur-commission-apporteur">
          calculateur de commission d&apos;apporteur
        </Link>{" "}
        compare gratuitement pourcentage, montant fixe et paliers progressifs ou rétroactifs.
      </Callout>

      <h2 id="taux">Quel taux de commission fixer ?</h2>
      <p>
        Il n&apos;existe ni taux légal ni taux « standard » : les pratiques varient énormément selon
        les secteurs et les marges. Plutôt que de copier un chiffre, partez de votre économie :
      </p>
      <ol>
        <li>
          Calculez votre <strong>marge</strong> sur une affaire type. Par exemple, 3 200 € de marge
          sur une affaire de 8 000 € HT.
        </li>
        <li>
          Décidez de la part de cette marge que vous acceptez de consacrer à l&apos;acquisition
          d&apos;un client. Par exemple 25 %, soit 800 €.
        </li>
        <li>
          Comparez ce montant à vos autres canaux (publicité, salons, commerciaux) : une affaire
          recommandée se paie uniquement quand elle est signée.
        </li>
        <li>
          Traduisez-le en règle : ici, 10 % du montant HT, ou 800 € fixes par affaire.
        </li>
      </ol>
      <p>
        Pensez aussi à l&apos;effort demandé : une simple mise en relation se rémunère moins
        qu&apos;une recommandation très qualifiée, accompagnée d&apos;une présentation personnelle.
      </p>

      <h2 id="assiette">Sur quel montant calculer la commission ?</h2>
      <p>
        L&apos;usage est de calculer la commission sur le <strong>montant hors taxes</strong> signé
        avec le client. Quelques cas à trancher dans le contrat :
      </p>
      <ul>
        <li>les contrats récurrents : commission sur la première année, ou sur toute la durée ?</li>
        <li>les remises accordées après coup : la commission est-elle recalculée ?</li>
        <li>les affaires annulées ou impayées : la commission est-elle due ?</li>
      </ul>

      <h2 id="versement">Quand verser la commission ?</h2>
      <p>
        Deux moments sont possibles : à la <strong>signature</strong> du client, ou après son{" "}
        <strong>paiement</strong>. Verser après encaissement évite de rémunérer une affaire qui ne
        sera jamais payée et protège votre trésorerie. C&apos;est le fonctionnement retenu par
        Reffo : la commission est calculée automatiquement à la signature (l&apos;apporteur
        connaît immédiatement son montant), puis devient due quand le client a payé.
      </p>
      <p>
        Le rythme compte autant que le montant : un versement <strong>mensuel</strong> et régulier
        entretient la confiance bien mieux que des paiements au fil de l&apos;eau. Voir comment{" "}
        <Link href="/fonctionnalites/paiement-commissions">
          automatiser le paiement mensuel des commissions
        </Link>
        .
      </p>

      <h2 id="facturation">Facturation et TVA</h2>
      <p>
        Un apporteur professionnel émet une facture pour sa commission, avec TVA sauf s&apos;il
        bénéficie de la franchise en base. Un particulier occasionnel ne facture pas : un relevé
        détaillé suffit, et il déclare ses commissions dans ses revenus. Côté entreprise, les
        commissions versées à un même bénéficiaire au-delà de 1 200 € par an doivent être déclarées
        (DAS2). Tous les détails dans notre guide{" "}
        <Link href="/guides/statut-fiscalite-apporteur-affaires">
          statut et fiscalité de l&apos;apporteur
        </Link>
        .
      </p>
    </>
  );
}
