import type { ContractSignature, PartnerContract, SignerRole } from "@reffo/types";
import { ShieldCheck } from "lucide-react";
import { cn } from "../lib/cn";

const dateTime = (value: string) =>
  new Intl.DateTimeFormat("fr-FR", {
    dateStyle: "long",
    timeStyle: "medium",
    timeZone: "Europe/Paris",
  }).format(new Date(value));

const ROLE_LABELS: Record<SignerRole, string> = {
  company: "Pour l'Entreprise",
  partner: "L'Apporteur",
};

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

function SignatureBlock({ role, signature }: { role: SignerRole; signature?: ContractSignature }) {
  return (
    <div
      className={cn(
        "rounded-control flex flex-col gap-1 border p-4 text-sm",
        signature ? "border-success/40 bg-success-soft/40" : "border-border border-dashed",
      )}
    >
      <p className="text-fg-muted text-xs font-semibold tracking-wide uppercase">
        {ROLE_LABELS[role]}
      </p>
      {signature ? (
        <>
          <p className="flex items-center gap-1.5 font-semibold">
            <ShieldCheck className="text-success-fg size-4" aria-hidden="true" />
            Signé électroniquement par {signature.signerName}
          </p>
          <p className="text-fg-muted">{signature.signerEmail}</p>
          <p className="text-fg-muted">Le {dateTime(signature.signedAt)}</p>
        </>
      ) : (
        <p className="text-fg-muted">En attente de signature</p>
      )}
    </div>
  );
}

/** Read-only rendering of a partner contract with its signature evidence. */
export function ContractDocument({
  contract,
  className,
}: {
  contract: PartnerContract;
  className?: string;
}) {
  const { content } = contract;
  const signature = (role: SignerRole) => contract.signatures.find((s) => s.role === role);
  const company = content.company;
  const partner = content.partner;

  return (
    <article className={cn("text-fg flex flex-col gap-6 leading-relaxed", className)}>
      <header className="flex flex-col gap-1 text-center">
        <h2 className="text-xl font-semibold tracking-tight">{content.title}</h2>
        <p className="text-fg-muted text-sm">Référence {contract.reference}</p>
      </header>

      <section className="flex flex-col gap-4">
        <p className="text-sm font-semibold">Entre les soussignés :</p>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Party
            title="L'Entreprise"
            lines={[
              company.legalName ?? company.name,
              company.address,
              company.registrationNumber ? `SIREN / SIRET : ${company.registrationNumber}` : null,
              company.vatNumber ? `TVA : ${company.vatNumber}` : null,
            ]}
          />
          <Party
            title="L'Apporteur"
            lines={[
              partner.displayName,
              partner.kind === "company" && partner.contactName
                ? `Représenté par ${partner.contactName}`
                : null,
              partner.registrationNumber ? `SIREN / SIRET : ${partner.registrationNumber}` : null,
              partner.email,
              partner.city,
            ]}
          />
        </div>
      </section>

      {content.articles.map((article) => (
        <section key={article.title} className="flex flex-col gap-2">
          <h3 className="text-sm font-semibold">{article.title}</h3>
          {article.paragraphs.map((paragraph) => (
            <p key={paragraph} className="text-fg-muted text-sm">
              {paragraph}
            </p>
          ))}
        </section>
      ))}

      <section className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <SignatureBlock role="company" signature={signature("company")} />
        <SignatureBlock role="partner" signature={signature("partner")} />
      </section>

      <section className="border-border flex flex-col gap-2 border-t pt-4 text-xs">
        <p className="font-semibold">Dossier de preuve</p>
        <p className="text-fg-muted">
          Empreinte SHA-256 du contrat :{" "}
          <span className="font-mono break-all">{contract.contentHash}</span>
        </p>
        {contract.signatures.map((s) => (
          <p key={s.role} className="text-fg-muted">
            {ROLE_LABELS[s.role]} — {s.signerName} ({s.signerEmail}), identité confirmée par code à
            usage unique envoyé par e-mail le {dateTime(s.otpVerifiedAt)}, signature le{" "}
            {dateTime(s.signedAt)}. Empreinte signée :{" "}
            <span className="font-mono break-all">{s.contentHash}</span>
          </p>
        ))}
      </section>
    </article>
  );
}
