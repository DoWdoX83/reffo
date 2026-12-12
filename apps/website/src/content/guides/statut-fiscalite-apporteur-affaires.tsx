import Link from "next/link";
import { Callout, KeyTakeaways } from "@/components/prose";

export default function StatutFiscalite() {
  return (
    <>
      <p>
        Rémunérer un apporteur d&apos;affaires entraîne des obligations des deux côtés : pour
        l&apos;apporteur, qui doit déclarer ses commissions, et pour l&apos;entreprise, qui doit les
        justifier et parfois les déclarer. Voici les repères essentiels, selon que l&apos;apporteur
        est un particulier ou un professionnel.
      </p>

      <Callout tone="warning" title="Repères généraux, pas un conseil personnalisé">
        Les règles fiscales et sociales évoluent et dépendent de chaque situation. Faites valider
        votre cas par votre expert-comptable ou un avocat.
      </Callout>

      <KeyTakeaways
        items={[
          "Il n'existe pas de statut juridique propre à l'apporteur d'affaires.",
          "Un particulier occasionnel déclare ses commissions dans ses revenus, en principe en BNC.",
          "Une activité habituelle est en principe commerciale et impose une immatriculation.",
          "L'entreprise déclare les commissions de plus de 1 200 € par an et par bénéficiaire (DAS2).",
        ]}
      />

      <h2 id="statut">Quel statut pour un apporteur d&apos;affaires ?</h2>
      <p>
        La loi ne prévoit pas de statut spécifique. Ce qui détermine les obligations de
        l&apos;apporteur, c&apos;est la <strong>fréquence</strong> de son activité : recommander un
        prospect de temps en temps n&apos;a pas les mêmes conséquences que vivre de
        l&apos;apport d&apos;affaires.
      </p>

      <h2 id="particulier">L&apos;apporteur particulier, occasionnel</h2>
      <p>
        Un salarié, un retraité ou un client qui recommande ponctuellement peut être rémunéré sans
        créer d&apos;entreprise. Ses commissions sont en principe imposables dans la catégorie des{" "}
        <strong>bénéfices non commerciaux (BNC)</strong>, à déclarer dans sa déclaration annuelle de
        revenus (déclaration complémentaire des revenus des professions non salariées).
      </p>
      <ul>
        <li>Il ne facture pas de TVA et n&apos;émet pas de facture au sens commercial.</li>
        <li>
          L&apos;entreprise lui remet un relevé détaillé des commissions versées, utile pour sa
          déclaration.
        </li>
        <li>Les prélèvements sociaux s&apos;appliquent sur ces revenus.</li>
      </ul>
      <Callout tone="info" title="Attention au caractère habituel">
        Si les recommandations deviennent régulières et constituent une vraie source de revenus,
        l&apos;activité perd son caractère occasionnel. L&apos;apporteur doit alors s&apos;immatriculer.
      </Callout>

      <h2 id="professionnel">L&apos;apporteur professionnel</h2>
      <p>
        Exercée à titre habituel, l&apos;intermédiation est en principe une{" "}
        <strong>activité commerciale</strong>. L&apos;apporteur doit s&apos;immatriculer, et ses
        revenus relèvent alors en principe des <strong>bénéfices industriels et commerciaux
        (BIC)</strong>. Plusieurs formes sont possibles :
      </p>
      <ul>
        <li>
          la <strong>micro-entreprise</strong>, la plus simple pour démarrer, avec des cotisations
          calculées sur le chiffre d&apos;affaires encaissé ;
        </li>
        <li>une entreprise individuelle au régime réel ;</li>
        <li>une société (SASU, EURL…), notamment si l&apos;apport s&apos;ajoute à une autre activité.</li>
      </ul>
      <p>
        L&apos;apporteur professionnel émet une <strong>facture</strong> pour chaque commission. Il
        applique la TVA, sauf s&apos;il bénéficie de la franchise en base, auquel cas sa facture
        porte la mention prévue par le Code général des impôts. Beaucoup d&apos;entreprises
        apporteuses (agences, cabinets, ESN) facturent simplement la commission via leur structure
        existante.
      </p>

      <h2 id="entreprise">Les obligations de l&apos;entreprise qui rémunère</h2>
      <h3>Justifier la charge</h3>
      <p>
        Les commissions versées sont des charges déductibles, à condition d&apos;être justifiées :
        contrat, facture ou relevé, et lien avec une affaire réellement signée. Un historique clair
        par affaire et par apporteur facilite grandement le travail de votre comptable.
      </p>
      <h3>Déclarer les commissions (DAS2)</h3>
      <p>
        Les entreprises doivent déclarer chaque année les commissions, courtages et honoraires
        versés à un même bénéficiaire lorsqu&apos;ils dépassent <strong>1 200 € sur l&apos;année</strong>,
        via la déclaration DAS2. Ne pas le faire expose à une amende et peut remettre en cause la
        déductibilité des sommes.
      </p>
      <h3>Conserver les preuves</h3>
      <p>
        Contrats signés, relevés de commissions, preuves de paiement : conservez-les. Dans Reffo,
        chaque contrat signé et chaque relevé mensuel restent accessibles à l&apos;entreprise et à
        l&apos;apporteur.{" "}
        <Link href="/fonctionnalites/paiement-commissions">
          Voir le paiement et les relevés de commissions
        </Link>
        .
      </p>

      <h2 id="reglementes">Les secteurs réglementés</h2>
      <p>
        Dans certains secteurs, rémunérer un intermédiaire est strictement encadré. Les principaux :
      </p>
      <ul>
        <li>
          <strong>Assurance et crédit</strong> : la simple indication d&apos;un client peut être
          admise, mais présenter, proposer ou aider à conclure un contrat relève de
          l&apos;intermédiation et impose une immatriculation à l&apos;ORIAS.
        </li>
        <li>
          <strong>Immobilier</strong> : la loi Hoguet réserve l&apos;entremise aux titulaires
          d&apos;une carte professionnelle et à leurs mandataires habilités. Un apporteur non habilité
          doit s&apos;en tenir à une simple mise en relation.
        </li>
        <li>
          <strong>Professions réglementées</strong> (experts-comptables, avocats, santé…) : les
          règles déontologiques peuvent limiter ou interdire la rétrocession d&apos;honoraires.
        </li>
      </ul>
      <p>
        Découvrez comment Reffo s&apos;adapte à{" "}
        <Link href="/solutions/courtage-assurance">l&apos;assurance et au courtage</Link>, à{" "}
        <Link href="/solutions/immobilier">l&apos;immobilier</Link> et à{" "}
        <Link href="/solutions/expertise-comptable-conseil">l&apos;expertise comptable</Link>, et
        relisez les points clés du{" "}
        <Link href="/guides/contrat-apporteur-affaires">contrat d&apos;apporteur</Link>.
      </p>
    </>
  );
}
