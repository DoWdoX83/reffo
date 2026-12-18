import "server-only";
import type { OutreachAttribution } from "@reffo/validation";
import { capture } from "@/lib/analytics";
import type { HandlerResult } from "@/lib/http/response";
import type { Logger } from "@/lib/logger";
import { unsubscribeTokenHash, visitTokenHash } from "./guards";
import { unsubscribeEmail } from "./pipeline";
import { check, db } from "./store";

const TOKEN = /^[A-Za-z0-9_-]{40,64}$/;

function html(status: number, title: string, message: string, form?: string): HandlerResult {
  const body = `<!doctype html>
<html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex"><title>${title} — Reffo</title>
<style>body{font-family:system-ui,-apple-system,sans-serif;background:#f7f7f8;color:#18181b;margin:0;display:grid;place-items:center;min-height:100vh}
main{background:#fff;border:1px solid #e4e4e7;border-radius:12px;padding:32px;max-width:440px;margin:16px}
h1{font-size:20px;margin:0 0 12px}p{line-height:1.5;color:#3f3f46}button{background:#18181b;color:#fff;border:0;border-radius:8px;padding:10px 16px;font-size:15px;cursor:pointer}</style>
</head><body><main><h1>${title}</h1><p>${message}</p>${form ?? ""}</main></body></html>`;
  return {
    status,
    body,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'",
      "Referrer-Policy": "no-referrer",
    },
  };
}

async function findEmail(token: string) {
  if (!TOKEN.test(token)) return null;
  const { data } = await db()
    .from("prospecting_emails")
    .select("id, status, campaign_id, variant, sector")
    .eq("unsubscribe_token_hash", unsubscribeTokenHash(token))
    .maybeSingle();
  return data;
}

const INVALID = () => html(404, "Lien invalide", "Ce lien de désinscription n'est pas valide. Vous pouvez aussi répondre « STOP » au message reçu ou écrire à contact@reffo.fr.");
const DONE = () => html(200, "Désinscription confirmée", "Vous ne recevrez plus aucun message de prospection de Reffo. Votre adresse est conservée sous forme chiffrée irréversible, uniquement pour garantir cette opposition.");

export const publicProspecting = {
  /** Confirmation page: link scanners that open URLs never unsubscribe anyone by themselves. */
  async page(token: string) {
    const email = await findEmail(token);
    if (!email) return INVALID();
    if (email.status === "unsubscribed") return DONE();
    return html(
      200,
      "Se désinscrire",
      "Confirmez que vous ne souhaitez plus recevoir de message de prospection de Reffo.",
      `<form method="post"><button type="submit">Confirmer la désinscription</button></form>`,
    );
  },

  /** Form submit and RFC 8058 one-click (List-Unsubscribe-Post). */
  async unsubscribe(token: string, log: Logger) {
    const email = await findEmail(token);
    if (!email) return INVALID();
    const already = email.status === "unsubscribed";
    await unsubscribeEmail(email.id, "link");
    if (!already) {
      const { data: campaign } = await db().from("prospecting_campaigns").select("slug").eq("id", email.campaign_id).maybeSingle();
      void capture("outreach_email_unsubscribed", `campaign:${campaign?.slug ?? "unknown"}`, { campaign: campaign?.slug ?? "unknown", variant: email.variant, sector: email.sector, channel: "link" }, log);
    }
    return DONE();
  },

  /** Aggregated landing counter (campaign, variant, sector, day), plus the visit of the message the link came from. */
  async landing(input: OutreachAttribution & { variant: string; sector: string; human: boolean; visit?: string }) {
    if (input.visit && input.human) {
      check(await db().rpc("prospecting_record_visit", { p_token_hash: visitTokenHash(input.visit) }));
    }
    const { data: campaign } = await db().from("prospecting_campaigns").select("id").eq("slug", input.campaign).maybeSingle();
    if (!campaign) return;
    check(
      await db().rpc("prospecting_record_landing", {
        p_campaign_slug: input.campaign,
        p_variant: input.variant,
        p_sector: input.sector,
        p_human: input.human,
      }),
    );
    if (input.human) {
      void capture("outreach_landing_viewed", `campaign:${input.campaign}`, { campaign: input.campaign, variant: input.variant, sector: input.sector });
    }
  },
};
