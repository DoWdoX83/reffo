import "server-only";
import {
  outreachEmailDecisionSchema,
  outreachEmailUpdateSchema,
  outreachEmailsQuerySchema,
  outreachLandingSchema,
  prospectReviewSchema,
  prospectingCampaignSchema,
  prospectingCampaignTransitionSchema,
  prospectingCampaignUpdateSchema,
  prospectingPromptResetSchema,
  prospectingPromptSchema,
  prospectingRunsQuerySchema,
  prospectingSettingsSchema,
  prospectingSmtpTestSchema,
  prospectingSuppressionSchema,
  prospectsQuerySchema,
} from "@reffo/validation";
import { cronJob } from "@/lib/http/cron";
import { authed, publicRoute } from "@/lib/http/route";
import { created, noContent, ok, paginated, paginationMeta } from "@/lib/http/response";
import { runTick } from "./pipeline";
import { prospectingService as service } from "./prospecting.service";
import { publicProspecting } from "./public";

const read = {} as const;
const write = { rateLimit: "sensitive" } as const;

export const runProspectingTick = cronJob("/v1/cron/prospecting", (log, request) =>
  runTick(log, { apiOrigin: new URL(request.url).origin }),
);

export const getProspectingOverview = authed(async (ctx) => ok(await service.overview(ctx)), read);

export const getProspectingSettings = authed(async (ctx) => ok(await service.settings(ctx)), read);
export const updateProspectingSettings = authed(
  async (ctx) => ok(await service.updateSettings(ctx, await ctx.body(prospectingSettingsSchema))),
  write,
);

export const saveProspectingPrompt = authed(
  async (ctx) => created(await service.savePrompt(ctx, await ctx.body(prospectingPromptSchema))),
  write,
);
export const resetProspectingPrompt = authed(async (ctx) => {
  await service.resetPrompt(ctx, (await ctx.body(prospectingPromptResetSchema)).kind);
  return noContent();
}, write);

export const listProspects = authed(async (ctx) => {
  const query = ctx.query(prospectsQuerySchema);
  const { items, total } = await service.companies(ctx, query);
  return paginated(items, paginationMeta(query.page, query.pageSize, total));
}, read);
export const getProspect = authed(async (ctx) => ok(await service.company(ctx, ctx.params.companyId ?? "")), read);
export const reviewProspect = authed(async (ctx) => {
  await service.reviewCompany(ctx, ctx.params.companyId ?? "", await ctx.body(prospectReviewSchema));
  return noContent();
}, write);
export const eraseProspect = authed(async (ctx) => {
  await service.eraseCompany(ctx, ctx.params.companyId ?? "");
  return noContent();
}, write);

export const addProspectingSuppression = authed(async (ctx) => {
  await service.suppress(ctx, await ctx.body(prospectingSuppressionSchema));
  return noContent();
}, write);

export const listOutreachEmails = authed(async (ctx) => {
  const query = ctx.query(outreachEmailsQuerySchema);
  const { items, total } = await service.emails(ctx, query);
  return paginated(items, paginationMeta(query.page, query.pageSize, total));
}, read);
export const getOutreachEmail = authed(async (ctx) => ok(await service.email(ctx, ctx.params.emailId ?? "")), read);
export const updateOutreachEmail = authed(
  async (ctx) => ok(await service.updateEmail(ctx, ctx.params.emailId ?? "", await ctx.body(outreachEmailUpdateSchema))),
  write,
);
export const decideOutreachEmail = authed(async (ctx) => {
  const { decision } = await ctx.body(outreachEmailDecisionSchema);
  await service.decideEmail(ctx, ctx.params.emailId ?? "", decision);
  return noContent();
}, write);

export const listProspectingCampaigns = authed(async (ctx) => ok(await service.campaigns(ctx)), read);
export const createProspectingCampaign = authed(
  async (ctx) => created(await service.createCampaign(ctx, await ctx.body(prospectingCampaignSchema))),
  write,
);
export const getProspectingCampaign = authed(
  async (ctx) => ok(await service.campaign(ctx, ctx.params.campaignId ?? "")),
  read,
);
export const updateProspectingCampaign = authed(
  async (ctx) =>
    ok(await service.updateCampaign(ctx, ctx.params.campaignId ?? "", await ctx.body(prospectingCampaignUpdateSchema))),
  write,
);
export const transitionProspectingCampaign = authed(
  async (ctx) =>
    ok(await service.transition(ctx, ctx.params.campaignId ?? "", await ctx.body(prospectingCampaignTransitionSchema))),
  write,
);

export const listProspectingRuns = authed(async (ctx) => {
  const query = ctx.query(prospectingRunsQuerySchema);
  const { items, total } = await service.runs(ctx, query);
  return paginated(items, paginationMeta(query.page, query.pageSize, total));
}, read);
export const runProspectingNow = authed(async (ctx) => ok(await service.runNow(ctx)), write);
export const testProspectingSmtp = authed(
  async (ctx) => ok(await service.smtpTest(ctx, (await ctx.body(prospectingSmtpTestSchema)).send)),
  write,
);

// ---- Public endpoints (no personal data in or out) -------------------------

export const showUnsubscribe = publicRoute(async (ctx) => publicProspecting.page(ctx.params.token ?? ""));
export const confirmUnsubscribe = publicRoute(async (ctx) => publicProspecting.unsubscribe(ctx.params.token ?? "", ctx.log));
export const recordOutreachLanding = publicRoute(async (ctx) => {
  await publicProspecting.landing(await ctx.body(outreachLandingSchema));
  return noContent();
});
