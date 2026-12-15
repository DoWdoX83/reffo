/**
 * Shared layout of every Reffo e-mail (API e-mails and Supabase Auth templates).
 * Table-based with inline styles: e-mail clients ignore stylesheets and flexbox.
 * Colors mirror packages/design-tokens/tokens.css. Self-contained (no imports) so
 * scripts/build-auth-emails.ts can render the Supabase templates with plain Node.
 */

const color = {
  background: "#F8F9FC",
  surface: "#FFFFFF",
  surfaceMuted: "#F2F3F7",
  border: "#E9EAF0",
  fg: "#141625",
  fgMuted: "#646979",
  brand: "#FF3F5E",
  primary: "#D41F45",
};

const font = "Geist, -apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif";
const mono = "'Geist Mono', ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";

export type EmailLinks = {
  /** Public website, hosting the logo and the legal pages. */
  website: string;
};

export type EmailItem = { title: string; meta?: string; body?: string };

export type EmailContent = {
  /** Inbox preview line, shown after the subject. */
  preheader: string;
  title: string;
  paragraphs: string[];
  /** One-time code displayed large (signing codes, OTP). */
  code?: string;
  items?: EmailItem[];
  action?: { label: string; url: string };
  /** Small grey text under the button (expiry, safety notice). */
  note?: string;
  /** Footer line explaining why the recipient gets this e-mail. */
  reason: string;
};

export function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

const legalLinks = (links: EmailLinks) => ({
  legalNotice: `${links.website}/mentions-legales`,
  privacy: `${links.website}/confidentialite`,
});

function button(action: { label: string; url: string }) {
  const href = escapeHtml(action.url);
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:28px 0 8px">
<tr><td align="center" bgcolor="${color.primary}" style="border-radius:10px;background:${color.primary}">
<a href="${href}" target="_blank" style="display:inline-block;padding:13px 24px;font-family:${font};font-size:15px;font-weight:600;line-height:20px;color:#FFFFFF;text-decoration:none;border-radius:10px">${escapeHtml(action.label)}</a>
</td></tr></table>
<p style="margin:0 0 4px;font-family:${font};font-size:12px;line-height:18px;color:${color.fgMuted}">Le bouton ne fonctionne pas ? Copiez ce lien dans votre navigateur :<br><a href="${href}" style="color:${color.fgMuted};word-break:break-all">${href}</a></p>`;
}

function codeBlock(code: string) {
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="margin:24px 0 8px">
<tr><td align="center" style="background:${color.surfaceMuted};border-radius:12px;padding:20px 12px;font-family:${mono};font-size:32px;font-weight:700;letter-spacing:8px;color:${color.fg}">${escapeHtml(code)}</td></tr></table>`;
}

function itemsBlock(items: EmailItem[]) {
  const rows = items
    .map(
      (
        item,
      ) => `<tr><td style="padding:14px 0;border-top:1px solid ${color.border};font-family:${font}">
<p style="margin:0;font-size:15px;line-height:22px;color:${color.fg}"><strong style="font-weight:600">${escapeHtml(item.title)}</strong>${item.meta ? `<span style="color:${color.fgMuted}"> · ${escapeHtml(item.meta)}</span>` : ""}</p>
${item.body ? `<p style="margin:4px 0 0;font-size:14px;line-height:21px;color:${color.fgMuted}">${escapeHtml(item.body)}</p>` : ""}
</td></tr>`,
    )
    .join("");
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="margin:20px 0 0;border-bottom:1px solid ${color.border}">${rows}</table>`;
}

export function renderEmailHtml(content: EmailContent, links: EmailLinks): string {
  const legal = legalLinks(links);
  const paragraphs = content.paragraphs
    .map(
      (p) =>
        `<p style="margin:0 0 14px;font-family:${font};font-size:15px;line-height:24px;color:${color.fg}">${escapeHtml(p)}</p>`,
    )
    .join("");

  return `<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light">
<meta name="supported-color-schemes" content="light">
<title>${escapeHtml(content.title)}</title>
<link href="https://fonts.googleapis.com/css2?family=Geist:wght@400;600;700;800&family=Geist+Mono:wght@700&display=swap" rel="stylesheet">
</head>
<body style="margin:0;padding:0;background:${color.background};-webkit-text-size-adjust:100%">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent">${escapeHtml(content.preheader)}&#8199;&#65279;&#847;&#8199;&#65279;&#847;&#8199;&#65279;&#847;&#8199;&#65279;&#847;</div>
<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" bgcolor="${color.background}" style="background:${color.background}">
<tr><td align="center" style="padding:32px 16px">
<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="max-width:560px">

<tr><td style="padding:0 4px 20px">
<a href="${escapeHtml(links.website)}" target="_blank" style="text-decoration:none">
<img src="${escapeHtml(links.website)}/email/logo.png" width="120" height="30" alt="reffo." style="display:block;border:0;outline:none;font-family:${font};font-size:24px;font-weight:800;letter-spacing:-1px;color:${color.fg}">
</a>
</td></tr>

<tr><td bgcolor="${color.surface}" style="background:${color.surface};border:1px solid ${color.border};border-radius:16px;padding:36px 32px">
<h1 style="margin:0 0 18px;font-family:${font};font-size:22px;line-height:30px;font-weight:700;letter-spacing:-0.4px;color:${color.fg}">${escapeHtml(content.title)}</h1>
${paragraphs}
${content.code ? codeBlock(content.code) : ""}
${content.items?.length ? itemsBlock(content.items) : ""}
${content.action ? button(content.action) : ""}
${content.note ? `<p style="margin:20px 0 0;font-family:${font};font-size:13px;line-height:20px;color:${color.fgMuted}">${escapeHtml(content.note)}</p>` : ""}
</td></tr>

<tr><td style="padding:24px 8px 0;font-family:${font};font-size:12px;line-height:19px;color:${color.fgMuted}">
<p style="margin:0 0 8px">${escapeHtml(content.reason)}</p>
<p style="margin:0">Reffo est édité par DOREVIA HOLDING, Éloise (France).<br>
<a href="${escapeHtml(legal.legalNotice)}" style="color:${color.fgMuted}">Mentions légales</a> · <a href="${escapeHtml(legal.privacy)}" style="color:${color.fgMuted}">Confidentialité</a> · <a href="mailto:contact@reffo.fr" style="color:${color.fgMuted}">contact@reffo.fr</a></p>
</td></tr>

</table>
</td></tr>
</table>
</body>
</html>`;
}

export function renderEmailText(content: EmailContent, links: EmailLinks): string {
  const legal = legalLinks(links);
  return [
    content.title,
    "",
    ...content.paragraphs.flatMap((p) => [p, ""]),
    ...(content.code ? [content.code, ""] : []),
    ...(content.items?.length
      ? [
          ...content.items.map(
            (i) => `• ${i.title}${i.meta ? ` (${i.meta})` : ""}${i.body ? ` — ${i.body}` : ""}`,
          ),
          "",
        ]
      : []),
    ...(content.action ? [`${content.action.label} : ${content.action.url}`, ""] : []),
    ...(content.note ? [content.note, ""] : []),
    "—",
    content.reason,
    "Reffo est édité par DOREVIA HOLDING, Éloise (France).",
    `Mentions légales : ${legal.legalNotice}`,
    `Confidentialité : ${legal.privacy}`,
  ].join("\n");
}
