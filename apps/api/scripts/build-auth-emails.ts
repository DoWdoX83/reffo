// Renders the Supabase Auth e-mail templates with the shared Reffo layout.
//
//   node apps/api/scripts/build-auth-emails.ts
//
// Writes supabase/templates/*.html. Paste each file and its subject in the Supabase
// dashboard (Authentication → Emails → Templates). `{{ .X }}` are Supabase variables.
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { type EmailContent, renderEmailHtml } from "../src/emails/layout.ts";

const website = process.env.NEXT_PUBLIC_WEBSITE_URL || "https://reffo.fr";
const out = join(dirname(fileURLToPath(import.meta.url)), "../../../supabase/templates");

const ignore =
  "Si vous n'êtes pas à l'origine de cette demande, ignorez cet e-mail : rien ne sera modifié.";
const reason = "Vous recevez cet e-mail suite à une action sur votre compte Reffo.";

const templates: Record<string, { subject: string; content: EmailContent }> = {
  confirmation: {
    subject: "Confirmez votre adresse e-mail",
    content: {
      preheader: "Un clic pour activer votre compte Reffo.",
      title: "Confirmez votre adresse e-mail",
      paragraphs: [
        "Bienvenue sur Reffo !",
        "Confirmez votre adresse {{ .Email }} pour activer votre compte et accéder à votre espace.",
      ],
      action: { label: "Confirmer mon adresse", url: "{{ .ConfirmationURL }}" },
      note: "Si vous n'avez pas créé de compte sur Reffo, ignorez cet e-mail.",
      reason,
    },
  },
  recovery: {
    subject: "Réinitialisez votre mot de passe",
    content: {
      preheader: "Choisissez un nouveau mot de passe pour votre compte Reffo.",
      title: "Réinitialisez votre mot de passe",
      paragraphs: [
        "Vous avez demandé à réinitialiser le mot de passe de votre compte Reffo ({{ .Email }}).",
        "Cliquez sur le bouton ci-dessous pour en choisir un nouveau.",
      ],
      action: { label: "Choisir un nouveau mot de passe", url: "{{ .ConfirmationURL }}" },
      note: `Ce lien est à usage unique et expire rapidement. ${ignore}`,
      reason,
    },
  },
  magic_link: {
    subject: "Votre lien de connexion",
    content: {
      preheader: "Connectez-vous à Reffo en un clic.",
      title: "Votre lien de connexion",
      paragraphs: ["Cliquez sur le bouton ci-dessous pour vous connecter à votre espace Reffo."],
      action: { label: "Me connecter", url: "{{ .ConfirmationURL }}" },
      note: `Ce lien est à usage unique et expire rapidement. ${ignore}`,
      reason,
    },
  },
  email_change: {
    subject: "Confirmez votre nouvelle adresse e-mail",
    content: {
      preheader: "Confirmez le changement d'adresse de votre compte Reffo.",
      title: "Confirmez votre nouvelle adresse",
      paragraphs: [
        "Vous avez demandé à remplacer l'adresse de votre compte Reffo {{ .Email }} par {{ .NewEmail }}.",
        "Cliquez sur le bouton ci-dessous pour confirmer ce changement.",
      ],
      action: { label: "Confirmer le changement", url: "{{ .ConfirmationURL }}" },
      note: ignore,
      reason,
    },
  },
  invite: {
    subject: "Vous êtes invité sur Reffo",
    content: {
      preheader: "Créez votre compte pour rejoindre votre espace Reffo.",
      title: "Vous êtes invité sur Reffo",
      paragraphs: [
        "Bonjour,",
        "Vous avez été invité à rejoindre Reffo, le logiciel de gestion des apporteurs d'affaires. Cliquez sur le bouton ci-dessous pour créer votre compte.",
      ],
      action: { label: "Accepter l'invitation", url: "{{ .ConfirmationURL }}" },
      note: "Ce lien est à usage unique et expire rapidement. Si vous ne vous attendiez pas à cette invitation, ignorez cet e-mail.",
      reason: "Vous recevez cet e-mail car quelqu'un vous a invité sur Reffo.",
    },
  },
  reauthentication: {
    subject: "Votre code de vérification",
    content: {
      preheader: "Code de vérification pour confirmer une action sensible sur Reffo.",
      title: "Votre code de vérification",
      paragraphs: ["Saisissez ce code sur Reffo pour confirmer votre identité."],
      code: "{{ .Token }}",
      note: `Ce code expire rapidement. ${ignore}`,
      reason,
    },
  },
};

mkdirSync(out, { recursive: true });
for (const [name, { subject, content }] of Object.entries(templates)) {
  writeFileSync(join(out, `${name}.html`), renderEmailHtml(content, { website }));
  console.log(`${name}.html  —  objet : ${subject}`);
}
