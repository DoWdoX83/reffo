import Link from "next/link";
import { Callout, KeyTakeaways } from "@/components/prose";

export default function DevelopperReseau() {
  return (
    <>
      <p>
        Beaucoup d&apos;entreprises ont des apporteurs « sur le papier » : quelques partenaires qui
        ont promis de penser à elles, et qui envoient une recommandation par an. Transformer la
        recommandation en <strong>canal d&apos;acquisition régulier</strong> demande une méthode :
        recruter les bonnes personnes, leur donner envie, leur simplifier la vie et les payer
        vite.
      </p>

      <KeyTakeaways
        items={[
          "Vos meilleurs apporteurs sont souvent déjà vos clients et vos partenaires.",
          "Une commission lisible et attractive vaut mieux qu'un barème compliqué.",
          "La transparence sur chaque recommandation et le paiement rapide créent la confiance.",
          "Mesurez la conversion par apporteur pour concentrer vos efforts.",
        ]}
      />

      <h2 id="qui">Qui peut devenir votre apporteur ?</h2>
      <p>Les meilleurs apporteurs partagent deux traits : ils côtoient vos clients idéaux et ils vous font confiance.</p>
      <ul>
        <li>
          <strong>Vos clients satisfaits</strong> : ils connaissent votre travail et fréquentent des
          entreprises qui leur ressemblent.
        </li>
        <li>
          <strong>Les partenaires complémentaires</strong> : ceux qui vendent avant, après ou à côté
          de vous (un expert-comptable pour un éditeur de logiciel de paie, un architecte pour une
          entreprise de rénovation, une agence web pour un hébergeur).
        </li>
        <li>
          <strong>Les prescripteurs de votre secteur</strong> : consultants, fédérations, réseaux
          d&apos;entrepreneurs.
        </li>
        <li>
          <strong>Vos anciens collaborateurs</strong> et votre réseau personnel.
        </li>
      </ul>
      <p>
        Commencez petit : dix apporteurs engagés valent mieux que cent inscrits passifs. Découvrez
        des exemples par secteur dans nos pages{" "}
        <Link href="/solutions">solutions par métier</Link>.
      </p>

      <h2 id="offre">Construire une offre qui donne envie</h2>
      <p>
        Un apporteur doit pouvoir répondre en une phrase à la question « qu&apos;est-ce que
        j&apos;y gagne ? ». Pour cela :
      </p>
      <ul>
        <li>
          <strong>Une commission lisible</strong> : « 10 % de l&apos;affaire signée » ou « 500 € par
          client » se retient ; un barème à six variables, non.
        </li>
        <li>
          <strong>Une commission à la hauteur</strong> de l&apos;effort et de votre marge. Notre{" "}
          <Link href="/guides/commission-apporteur-affaires">guide sur la commission</Link>{" "}
          détaille la méthode.
        </li>
        <li>
          <strong>Des paliers pour les plus actifs</strong> : un taux qui augmente avec le nombre
          d&apos;affaires récompense l&apos;engagement sans coûter plus cher sur les apporteurs
          occasionnels.
        </li>
        <li>
          <strong>Un argument client</strong> : expliquez pourquoi recommander votre entreprise rend
          service à leurs contacts. L&apos;apporteur doit être fier de vous recommander.
        </li>
      </ul>

      <h2 id="onboarding">Un démarrage sans friction</h2>
      <p>
        Chaque étape administrative fait perdre des apporteurs. L&apos;idéal : une invitation par
        e-mail, un contrat lu et signé en ligne depuis le téléphone, et un formulaire de
        recommandation qui prend une minute.
      </p>
      <p>
        Dans Reffo, l&apos;apporteur reçoit une invitation, crée son compte, signe son{" "}
        <Link href="/fonctionnalites/contrat-apporteur-affaires">contrat en ligne</Link> et peut
        transmettre sa première affaire dans la foulée, depuis un{" "}
        <Link href="/fonctionnalites/espace-apporteur">espace pensé pour le mobile</Link>. Pour lui,
        c&apos;est gratuit.
      </p>

      <h2 id="confiance">Créer la confiance : transparence et rapidité</h2>
      <p>
        Le premier motif d&apos;abandon d&apos;un apporteur, c&apos;est le silence. Il recommande un
        contact, puis n&apos;a plus de nouvelles pendant des semaines. Il ne sait pas si
        l&apos;affaire a été signée, ni s&apos;il sera payé. Il arrête.
      </p>
      <ul>
        <li>
          <strong>Montrez l&apos;avancement</strong> de chaque recommandation : reçue, en cours,
          signée, perdue.
        </li>
        <li>
          <strong>Prévenez immédiatement</strong> quand une affaire est signée et annoncez le
          montant de la commission.
        </li>
        <li>
          <strong>Payez à date fixe</strong>, chaque mois, avec un relevé clair.
        </li>
      </ul>
      <Callout tone="tip" title="Notifications en temps réel">
        Avec Reffo, l&apos;apporteur reçoit une notification dès que son affaire est signée, quand
        sa commission devient due et quand il est payé. Plus besoin de répondre à « alors, ça a
        donné quoi ? ».
      </Callout>

      <h2 id="animer">Animer le réseau dans la durée</h2>
      <ul>
        <li>
          <strong>Remerciez</strong> chaque recommandation, même quand elle n&apos;aboutit pas, et
          expliquez pourquoi.
        </li>
        <li>
          <strong>Donnez des nouvelles</strong> régulièrement : nouvelles offres, cas clients,
          types de prospects recherchés.
        </li>
        <li>
          <strong>Valorisez les meilleurs</strong> : un classement des apporteurs les plus actifs,
          un palier supérieur, une attention particulière.
        </li>
        <li>
          <strong>Relancez les inactifs</strong> avec un message personnalisé plutôt qu&apos;une
          newsletter générique.
        </li>
      </ul>

      <h2 id="mesurer">Mesurer ce que rapporte chaque apporteur</h2>
      <p>Quelques indicateurs suffisent pour piloter un réseau :</p>
      <ul>
        <li>le nombre d&apos;affaires transmises et signées, par apporteur ;</li>
        <li>le taux de conversion des recommandations ;</li>
        <li>le chiffre d&apos;affaires signé grâce au réseau ;</li>
        <li>le montant des commissions rapporté à ce chiffre d&apos;affaires.</li>
      </ul>
      <p>
        Vous verrez vite qu&apos;une minorité d&apos;apporteurs génère la majorité des affaires.
        C&apos;est sur eux qu&apos;il faut investir. Les{" "}
        <Link href="/fonctionnalites/statistiques">statistiques Reffo</Link> calculent ces
        indicateurs automatiquement, avec un classement des meilleurs apporteurs.
      </p>

      <h2 id="erreurs">Les erreurs qui tuent un programme d&apos;apporteurs</h2>
      <ol>
        <li>
          <strong>Payer en retard</strong> ou oublier une commission : la confiance ne revient pas.
        </li>
        <li>
          <strong>Changer les règles</strong> en cours de route sans prévenir : un barème modifié
          doit s&apos;appliquer aux nouvelles affaires, pas à celles déjà signées.
        </li>
        <li>
          <strong>Laisser des recommandations sans suite</strong> : un prospect recommandé doit être
          rappelé vite.
        </li>
        <li>
          <strong>Ne pas formaliser</strong> : sans contrat, chaque commission devient une
          négociation. Voir notre{" "}
          <Link href="/guides/contrat-apporteur-affaires">guide du contrat d&apos;apporteur</Link>.
        </li>
        <li>
          <strong>Tout gérer dans un tableur</strong> : au-delà de quelques apporteurs, les erreurs
          de calcul et les oublis deviennent inévitables.
        </li>
      </ol>
    </>
  );
}
