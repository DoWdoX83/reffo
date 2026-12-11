#!/usr/bin/env node
// Links the `reffo` plan to its Stripe product and prices.
//
//   pnpm stripe:sync-plan --monthly price_xxx [--yearly price_yyy] [--vat 20]
//
// - Reads the prices from Stripe (amount, currency, interval) and copies them into
//   `plans`: Stripe stays the source of truth for what customers are charged.
// - Finds or creates a fixed, exclusive VAT Tax Rate (Stripe Tax is not used).
// - Finds or creates a payment method configuration offering SEPA Direct Debit only.
// The Stripe secret key is read from the root .env and never printed.

import { parseArgs } from "node:util";
import { connect, loadRootEnv } from "../db/connection.mjs";

const PLAN_ID = "reffo";
const { values: args } = parseArgs({
  options: {
    monthly: { type: "string" },
    yearly: { type: "string" },
    vat: { type: "string", default: "20" },
  },
});
if (!args.monthly) {
  console.error("Usage: pnpm stripe:sync-plan --monthly price_xxx [--yearly price_yyy] [--vat 20]");
  process.exit(1);
}

loadRootEnv();
const key = process.env.STRIPE_SECRET_KEY;
if (!key) {
  console.error("STRIPE_SECRET_KEY manquante dans .env");
  process.exit(1);
}
const mode = key.startsWith("sk_live_") || key.startsWith("rk_live_") ? "live" : "test";

async function stripe(method, path, form) {
  const response = await fetch(`https://api.stripe.com/v1/${path}`, {
    method,
    headers: {
      authorization: `Bearer ${key}`,
      ...(form ? { "content-type": "application/x-www-form-urlencoded" } : {}),
    },
    body: form ? new URLSearchParams(form) : undefined,
  });
  const body = await response.json();
  if (body.error) throw new Error(`Stripe ${path}: ${body.error.code ?? body.error.type}`);
  return body;
}

async function price(id, interval) {
  const p = await stripe("GET", `prices/${encodeURIComponent(id)}`);
  const problems = [];
  if (!p.active) problems.push("inactif");
  if (p.currency !== "eur") problems.push(`devise ${p.currency}`);
  if (p.recurring?.interval !== interval || p.recurring?.interval_count !== 1)
    problems.push(`périodicité ${p.recurring?.interval_count} ${p.recurring?.interval}`);
  if (p.livemode !== (mode === "live")) problems.push("mode test/live différent de la clé");
  if (problems.length) throw new Error(`Prix ${id} invalide : ${problems.join(", ")}`);
  return p;
}

const monthly = await price(args.monthly, "month");
const yearly = args.yearly ? await price(args.yearly, "year") : null;
if (yearly && yearly.product !== monthly.product) {
  throw new Error("Les prix mensuel et annuel doivent appartenir au même produit Stripe.");
}

const percentage = Number(args.vat);
if (!(percentage > 0 && percentage < 100)) throw new Error("--vat doit être un pourcentage.");
const marker = `vat_fr_${String(percentage).replace(".", "_")}`;
const rates = await stripe("GET", "tax_rates?active=true&limit=100");
let taxRate = rates.data.find(
  (r) => r.metadata?.reffo === marker && !r.inclusive && r.percentage === percentage,
);
if (!taxRate) {
  taxRate = await stripe("POST", "tax_rates", {
    display_name: "TVA",
    description: `TVA ${percentage} % (France)`,
    percentage: String(percentage),
    inclusive: "false",
    country: "FR",
    jurisdiction: "FR",
    tax_type: "vat",
    "metadata[reffo]": marker,
  });
  console.log(`Taux de TVA créé dans Stripe : ${percentage} % (${taxRate.id})`);
} else {
  console.log(`Taux de TVA existant réutilisé : ${percentage} % (${taxRate.id})`);
}

// Checkout no longer accepts `payment_method_types`: a payment method configuration
// restricts the session to SEPA Direct Debit (cheaper than cards for subscriptions).
const PMC_NAME = "reffo — Prélèvement SEPA";
const configs = await stripe("GET", "payment_method_configurations?limit=100");
let pmc = configs.data.find((c) => c.name === PMC_NAME && c.active);
if (!pmc) {
  pmc = await stripe("POST", "payment_method_configurations", {
    name: PMC_NAME,
    "sepa_debit[display_preference][preference]": "on",
  });
  console.log(`Configuration de paiement créée : ${pmc.id}`);
}
const toDisable = Object.entries(pmc)
  .filter(([method, value]) => method !== "sepa_debit" && value?.display_preference?.value === "on")
  .map(([method]) => method);
const update = Object.fromEntries([
  ["sepa_debit[display_preference][preference]", "on"],
  ...toDisable.map((method) => [`${method}[display_preference][preference]`, "off"]),
]);
pmc = await stripe("POST", `payment_method_configurations/${pmc.id}`, update);
const enabled = Object.entries(pmc)
  .filter(([, value]) => value?.display_preference?.value === "on")
  .map(([method]) => method);
console.log(`Moyens de paiement proposés au checkout : ${enabled.join(", ") || "aucun"}`);
if (!pmc.sepa_debit?.available) {
  console.warn(
    "⚠ Le prélèvement SEPA n'est pas encore activé sur le compte Stripe " +
      "(Paramètres → Moyens de paiement → Prélèvement SEPA). Le checkout échouera tant qu'il ne l'est pas.",
  );
}

const sql = connect();
try {
  const updated = await sql`
    update public.plans set
      stripe_product_id = ${monthly.product},
      stripe_price_monthly_id = ${monthly.id},
      monthly_price_minor = ${monthly.unit_amount},
      stripe_price_yearly_id = ${yearly?.id ?? null},
      yearly_price_minor = ${yearly?.unit_amount ?? null},
      stripe_tax_rate_id = ${taxRate.id},
      stripe_payment_method_configuration_id = ${pmc.id}
    where id = ${PLAN_ID}
    returning id, monthly_price_minor, yearly_price_minor`;
  if (!updated.length) throw new Error(`Offre ${PLAN_ID} introuvable`);
  const row = updated[0];
  console.log(
    `Offre ${row.id} liée à Stripe (${mode}) : ${Number(row.monthly_price_minor) / 100} € HT/mois` +
      (row.yearly_price_minor ? `, ${Number(row.yearly_price_minor) / 100} € HT/an` : ""),
  );
} finally {
  await sql.end();
}
