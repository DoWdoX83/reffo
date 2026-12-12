import "server-only";
import { authed } from "@/lib/http/route";
import { ok } from "@/lib/http/response";
import { bankAccountsService } from "./bank-accounts.service";

export const getOwnBankAccount = authed(async (ctx) => ok(await bankAccountsService.getOwn(ctx)));

export const saveOwnBankAccount = authed(async (ctx) => ok(await bankAccountsService.save(ctx)));

export const getOwnBankDocument = authed(async (ctx) =>
  ok(await bankAccountsService.ownDocument(ctx)),
);

export const getPartnerBankAccount = authed(async (ctx) =>
  ok(
    await bankAccountsService.getForCompany(
      ctx,
      ctx.params.orgId ?? "",
      ctx.params.partnerId ?? "",
    ),
  ),
);

export const getPartnerBankDocument = authed(async (ctx) =>
  ok(
    await bankAccountsService.companyDocument(
      ctx,
      ctx.params.orgId ?? "",
      ctx.params.partnerId ?? "",
    ),
  ),
);
