import type { CommissionStatement } from "@reffo/types";
import { BadgeCheck } from "lucide-react";
import { cn } from "../lib/cn";

const date = (value: string) =>
  new Intl.DateTimeFormat("fr-FR", { dateStyle: "long", timeZone: "UTC" }).format(
    new Date(`${value.slice(0, 10)}T00:00:00Z`),
  );

const month = (value: string) =>
  new Intl.DateTimeFormat("fr-FR", { month: "long", year: "numeric", timeZone: "UTC" }).format(
    new Date(`${value.slice(0, 10)}T00:00:00Z`),
  );

function Party({ title, lines }: { title: string; lines: (string | null)[] }) {
  return (
    <div className="flex flex-col gap-0.5">
      <p className="text-fg-muted text-xs font-semibold tracking-wide uppercase">{title}</p>
      {lines.filter(Boolean).map((line) => (
        <p key={line} className="text-sm">
          {line}
        </p>
      ))}
    </div>
  );
}

/** Receipt proving a company paid a partner's commissions for a month (frozen content). */
export function StatementDocument({
  statement,
  className,
}: {
  statement: CommissionStatement;
  className?: string;
}) {
  const money = (minor: number) =>
    new Intl.NumberFormat("fr-FR", { style: "currency", currency: statement.currency }).format(
      minor / 100,
    );
  const { company, partner } = statement;

  return (
    <article className={cn("text-fg flex flex-col gap-6 leading-relaxed", className)}>
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h2 className="text-xl font-semibold tracking-tight">Relevé de commissions acquitté</h2>
          <p className="text-fg-muted text-sm">
            N° {statement.number} · Affaires encaissées en {month(statement.periodMonth)}
          </p>
        </div>
        <p className="border-success/40 bg-success-soft/40 text-success-fg rounded-control inline-flex items-center gap-1.5 border px-3 py-1.5 text-sm font-semibold">
          <BadgeCheck className="size-4" aria-hidden="true" />
          Payé le {date(statement.paidOn)}
        </p>
      </header>

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Party
          title="Payé par (l'Entreprise)"
          lines={[
            company.legalName ?? company.name,
            company.address,
            company.registrationNumber ? `SIREN / SIRET : ${company.registrationNumber}` : null,
            company.vatNumber ? `TVA : ${company.vatNumber}` : null,
          ]}
        />
        <Party
          title="Bénéficiaire (l'Apporteur)"
          lines={[
            partner.displayName,
            partner.address,
            partner.registrationNumber ? `SIREN / SIRET : ${partner.registrationNumber}` : null,
            partner.vatNumber ? `TVA : ${partner.vatNumber}` : null,
            partner.email,
          ]}
        />
      </section>

      <section className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-border text-fg-muted border-b text-left text-xs">
              <th className="py-2 pr-3 font-medium">Affaire</th>
              <th className="py-2 pr-3 font-medium">Signée le</th>
              <th className="py-2 pr-3 font-medium">Encaissée le</th>
              <th className="py-2 pr-3 text-right font-medium">Montant signé</th>
              <th className="py-2 text-right font-medium">Commission</th>
            </tr>
          </thead>
          <tbody>
            {statement.lines.map((line) => (
              <tr key={line.dealId} className="border-border border-b align-top">
                <td className="py-2 pr-3">
                  <p className="font-medium">{line.title}</p>
                  <p className="text-fg-muted text-xs">{line.reference}</p>
                </td>
                <td className="py-2 pr-3 whitespace-nowrap">{date(line.signedOn)}</td>
                <td className="py-2 pr-3 whitespace-nowrap">
                  {line.clientPaidOn ? date(line.clientPaidOn) : "—"}
                </td>
                <td className="py-2 pr-3 text-right whitespace-nowrap">
                  {line.baseAmountMinor == null ? "—" : money(line.baseAmountMinor)}
                </td>
                <td className="py-2 text-right font-medium whitespace-nowrap">
                  {money(line.amountMinor)}
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <td colSpan={4} className="pt-3 pr-3 text-right font-semibold">
                Total payé
              </td>
              <td className="pt-3 text-right text-base font-semibold whitespace-nowrap">
                {money(statement.totalMinor)}
              </td>
            </tr>
          </tfoot>
        </table>
      </section>

      <section className="border-border text-fg-muted flex flex-col gap-1 border-t pt-4 text-xs">
        <p>
          {statement.method === "stripe"
            ? `Montant prélevé sur le compte de l'Entreprise et versé à l'Apporteur via Reffo (Stripe) le ${date(statement.paidOn)}.`
            : `Paiement effectué directement par l'Entreprise le ${date(statement.paidOn)} et déclaré sur Reffo.`}
          {statement.reference ? ` Référence : ${statement.reference}.` : ""}
        </p>
        <p>
          Document émis par Reffo le {date(statement.createdAt)} pour le compte de l'Entreprise. Son
          contenu est figé à l'émission.
        </p>
      </section>
    </article>
  );
}
