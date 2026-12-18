/**
 * Layout of the prospecting e-mails (AI agent), styled like the other Reffo e-mails but
 * letter-style: no title, the link as a button, a signature and an opt-out link. No remote
 * resource (logo attached inline, system fonts): clients never show a "blocked content" bar.
 * Separate from layout.ts on purpose: product and Supabase Auth e-mails stay untouched.
 */
import { escapeHtml } from "./layout";
import { OUTREACH_LOGO_CID, OUTREACH_LOGO_PNG_BASE64 } from "./outreach-logo";

const color = {
  background: "#F8F9FC",
  surface: "#FFFFFF",
  border: "#E9EAF0",
  fg: "#141625",
  fgMuted: "#646979",
  primary: "#D41F45",
};

const font = "Geist, -apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif";

export type OutreachEmailContent = {
  /** Inbox preview line, shown after the subject. */
  preheader: string;
  /** Paragraphs before the button. */
  paragraphs: string[];
  action?: { label: string; url: string };
  /** Paragraphs after the button. */
  closing: string[];
  /** First line in bold (name), the others in grey. */
  signature: string[];
  /** Why the recipient gets this e-mail. */
  reason: string;
  unsubscribeUrl: string;
  /** Public website, hosting the legal pages. */
  website: string;
  /** `inline`: logo attached to the e-mail (never blocked); `embedded`: data URI for previews inside the admin (CSP allows `data:` only). */
  logo: "inline" | "embedded";
};

const paragraph = (p: string) =>
  `<p style="margin:0 0 14px;font-family:${font};font-size:15px;line-height:24px;color:${color.fg}">${escapeHtml(p)}</p>`;

function button(action: { label: string; url: string }) {
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:12px 0 26px">
<tr><td align="center" bgcolor="${color.primary}" style="border-radius:10px;background:${color.primary}">
<a href="${escapeHtml(action.url)}" target="_blank" style="display:inline-block;padding:13px 24px;font-family:${font};font-size:15px;font-weight:600;line-height:20px;color:#FFFFFF;text-decoration:none;border-radius:10px">${escapeHtml(action.label)}</a>
</td></tr></table>`;
}

function signatureBlock(lines: string[]) {
  const [name = "", ...rest] = lines.map(escapeHtml);
  return `<p style="margin:22px 0 0;font-family:${font};font-size:15px;line-height:22px;color:${color.fg}"><strong style="font-weight:600">${name}</strong>${rest.length ? `<br><span style="font-size:14px;color:${color.fgMuted}">${rest.join("<br>")}</span>` : ""}</p>`;
}

export function renderOutreachHtml(content: OutreachEmailContent): string {
  const website = escapeHtml(content.website);
  const muted = `color:${color.fgMuted}`;
  return `<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light">
<meta name="supported-color-schemes" content="light">
<title>${escapeHtml(content.preheader)}</title>
</head>
<body style="margin:0;padding:0;background:${color.background};-webkit-text-size-adjust:100%">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent">${escapeHtml(content.preheader)}&#8199;&#65279;&#847;&#8199;&#65279;&#847;&#8199;&#65279;&#847;</div>
<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" bgcolor="${color.background}" style="background:${color.background}">
<tr><td align="center" style="padding:32px 16px">
<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="max-width:560px">

<tr><td style="padding:0 4px 20px">
<a href="${website}" target="_blank" style="text-decoration:none">
<img src="${content.logo === "inline" ? `cid:${OUTREACH_LOGO_CID}` : `data:image/png;base64,${OUTREACH_LOGO_PNG_BASE64}`}" width="120" height="30" alt="reffo." style="display:block;border:0;outline:none;font-family:${font};font-size:24px;font-weight:800;letter-spacing:-1px;color:${color.fg}">
</a>
</td></tr>

<tr><td bgcolor="${color.surface}" style="background:${color.surface};border:1px solid ${color.border};border-radius:16px;padding:36px 32px">
${content.paragraphs.map(paragraph).join("")}
${content.action ? button(content.action) : ""}${content.closing.map(paragraph).join("")}${signatureBlock(content.signature)}
</td></tr>

<tr><td style="padding:24px 8px 0;font-family:${font};font-size:12px;line-height:19px;${muted}">
<p style="margin:0 0 8px">${escapeHtml(content.reason)}</p>
<p style="margin:0">Reffo est édité par DOREVIA HOLDING, Éloise (France).<br>
<a href="${escapeHtml(content.unsubscribeUrl)}" style="${muted}">Se désinscrire</a> · <a href="${website}/mentions-legales" style="${muted}">Mentions légales</a> · <a href="${website}/confidentialite" style="${muted}">Confidentialité</a> · <a href="mailto:contact@reffo.fr" style="${muted}">contact@reffo.fr</a></p>
</td></tr>

</table>
</td></tr>
</table>
</body>
</html>`;
}
