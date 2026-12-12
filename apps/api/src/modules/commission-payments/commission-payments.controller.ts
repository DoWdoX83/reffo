import "server-only";
import {
  commissionCollectionDaySchema,
  commissionPayoutModeSchema,
  payCommissionStatementSchema,
} from "@reffo/validation";
import { authed } from "@/lib/http/route";
import { created, ok } from "@/lib/http/response";
import { commissionPaymentsService } from "./commission-payments.service";

export const setCommissionPayoutMode = authed(async (ctx) =>
  ok(
    await commissionPaymentsService.setPayoutMode(
      ctx,
      ctx.params.orgId ?? "",
      await ctx.body(commissionPayoutModeSchema),
    ),
  ),
);

export const listCommissionDues = authed(async (ctx) =>
  ok(await commissionPaymentsService.dues(ctx, ctx.params.orgId ?? "")),
);

export const listCommissionStatements = authed(async (ctx) =>
  ok(await commissionPaymentsService.listStatements(ctx, ctx.params.orgId ?? "")),
);

export const payCommissionStatement = authed(async (ctx) =>
  created(
    await commissionPaymentsService.payStatement(
      ctx,
      ctx.params.orgId ?? "",
      await ctx.body(payCommissionStatementSchema),
    ),
  ),
);

export const getCommissionStatement = authed(async (ctx) =>
  ok(
    await commissionPaymentsService.getStatement(
      ctx,
      ctx.params.orgId ?? "",
      ctx.params.statementId ?? "",
    ),
  ),
);

export const listPartnerCommissionStatements = authed(async (ctx) =>
  ok(await commissionPaymentsService.listForPartner(ctx)),
);

export const getPartnerCommissionStatement = authed(async (ctx) =>
  ok(await commissionPaymentsService.getForPartner(ctx, ctx.params.statementId ?? "")),
);

export const setCommissionCollectionDay = authed(async (ctx) =>
  ok(
    await commissionPaymentsService.setCollectionDay(
      ctx,
      ctx.params.orgId ?? "",
      await ctx.body(commissionCollectionDaySchema),
    ),
  ),
);

export const getCommissionFeeSchedule = authed(async (ctx) =>
  ok(await commissionPaymentsService.feeSchedule(ctx, ctx.params.orgId ?? "")),
);
