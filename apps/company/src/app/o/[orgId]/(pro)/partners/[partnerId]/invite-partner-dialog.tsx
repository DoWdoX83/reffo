"use client";

import type { CommissionRule, PartnerContract, PartnerInvitationLink } from "@reffo/types";
import {
  Alert,
  Button,
  ContractDocument,
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  SignaturePanel,
  Spinner,
  cn,
  toast,
} from "@reffo/ui";
import { ArrowLeft, Copy, FileSignature, Send } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { CommissionRuleSummary } from "@/components/commission-rule-summary";
import {
  contractChallengeAction,
  createContractAction,
  createPartnerInvitationAction,
  signContractAction,
} from "../actions";

type Step = "rule" | "sign" | "link";

function stepFor(contract: PartnerContract | null): Step {
  if (contract?.status === "awaiting_company") return "sign";
  if (contract?.status === "awaiting_partner") return "link";
  return "rule";
}

export function InvitePartnerDialog({
  organizationId,
  partnerId,
  email,
  rules,
  contract: initialContract,
}: {
  organizationId: string;
  partnerId: string;
  email: string | null;
  rules: CommissionRule[];
  contract: PartnerContract | null;
}) {
  const t = useTranslations("partners.invite");
  const tCommon = useTranslations("common");
  const format = useFormatter();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<Step>(stepFor(initialContract));
  const [contract, setContract] = useState(initialContract);
  const [ruleId, setRuleId] = useState<string | null>(rules.length === 1 ? rules[0]!.id : null);
  const [link, setLink] = useState<PartnerInvitationLink | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const generateLink = () => {
    setError(null);
    startTransition(async () => {
      const result = await createPartnerInvitationAction(organizationId, partnerId);
      if (!result.ok) {
        setError(result.message);
        return;
      }
      setLink(result.data);
    });
  };

  const onOpenChange = (next: boolean) => {
    setOpen(next);
    setError(null);
    if (next) {
      const initial = stepFor(contract);
      setStep(initial);
      if (initial === "link" && !link) generateLink();
    } else {
      router.refresh();
    }
  };

  const createContract = () => {
    if (!ruleId) return;
    setError(null);
    startTransition(async () => {
      const result = await createContractAction(organizationId, partnerId, ruleId);
      if (!result.ok) {
        setError(result.message);
        return;
      }
      setContract(result.data);
      setStep("sign");
    });
  };

  const onSigned = () => {
    toast.success(t("signed"));
    setStep("link");
    generateLink();
  };

  const copy = async () => {
    if (!link) return;
    await navigator.clipboard.writeText(link.url);
    toast.success(t("copied"));
  };

  const triggerLabel = contract?.status === "awaiting_company" ? t("resumeSigning") : t("button");

  return (
    <>
      <Button
        variant="secondary"
        onClick={() => onOpenChange(true)}
        disabled={!email}
        title={email ? undefined : t("emailRequired")}
      >
        {contract?.status === "awaiting_company" ? (
          <FileSignature aria-hidden="true" />
        ) : (
          <Send aria-hidden="true" />
        )}
        {triggerLabel}
      </Button>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className={cn(step === "sign" && "max-h-[calc(100dvh-2rem)] max-w-3xl")}>
          {step === "rule" && (
            <>
              <DialogHeader>
                <DialogTitle>{t("ruleTitle")}</DialogTitle>
                <DialogDescription>{t("ruleDescription")}</DialogDescription>
              </DialogHeader>
              <DialogBody className="flex flex-col gap-3">
                {error && <Alert tone="danger">{error}</Alert>}
                {rules.length === 0 ? (
                  <Alert tone="warning">
                    {t("noRules")}{" "}
                    <Link
                      href={`/o/${organizationId}/commissions`}
                      className="font-semibold underline"
                    >
                      {t("createRule")}
                    </Link>
                  </Alert>
                ) : (
                  <div
                    role="radiogroup"
                    aria-label={t("ruleTitle")}
                    className="flex flex-col gap-2"
                  >
                    {rules.map((rule) => (
                      <label
                        key={rule.id}
                        className={cn(
                          "rounded-control flex cursor-pointer flex-col gap-1 border p-4 transition-colors",
                          "has-[:focus-visible]:ring-brand/40 has-[:focus-visible]:ring-2",
                          ruleId === rule.id
                            ? "border-primary bg-primary-soft"
                            : "border-border hover:bg-surface-muted",
                        )}
                      >
                        <input
                          type="radio"
                          name="rule"
                          value={rule.id}
                          checked={ruleId === rule.id}
                          onChange={() => setRuleId(rule.id)}
                          className="sr-only"
                        />
                        <span className="text-sm font-semibold">{rule.name}</span>
                        <span className="text-fg-muted text-sm">
                          <CommissionRuleSummary rule={rule} />
                        </span>
                      </label>
                    ))}
                  </div>
                )}
                <p className="text-fg-muted text-xs">{t("ruleNotice")}</p>
              </DialogBody>
              <DialogFooter>
                <Button variant="ghost" onClick={() => onOpenChange(false)}>
                  {tCommon("cancel")}
                </Button>
                <Button onClick={createContract} loading={pending} disabled={!ruleId}>
                  <FileSignature aria-hidden="true" />
                  {t("generateContract")}
                </Button>
              </DialogFooter>
            </>
          )}

          {step === "sign" && contract && (
            <>
              <DialogHeader>
                <DialogTitle>{t("signTitle")}</DialogTitle>
                <DialogDescription>{t("signDescription")}</DialogDescription>
              </DialogHeader>
              <DialogBody className="flex flex-col gap-5">
                <div className="border-border bg-surface-muted/40 rounded-control max-h-[45vh] overflow-y-auto border p-5">
                  <ContractDocument contract={contract} />
                </div>
                <SignaturePanel
                  consentLabel={t("consent")}
                  requestCode={() => contractChallengeAction(organizationId, partnerId)}
                  sign={(code) => signContractAction(organizationId, partnerId, code)}
                  onSigned={onSigned}
                />
              </DialogBody>
              <DialogFooter>
                <Button variant="ghost" onClick={() => setStep("rule")}>
                  <ArrowLeft aria-hidden="true" />
                  {t("changeRule")}
                </Button>
              </DialogFooter>
            </>
          )}

          {step === "link" && (
            <>
              <DialogHeader>
                <DialogTitle>{t("title")}</DialogTitle>
                <DialogDescription>
                  {t("description", { email: link?.email ?? email ?? "" })}
                </DialogDescription>
              </DialogHeader>
              <DialogBody className="flex flex-col gap-4">
                {error && <Alert tone="danger">{error}</Alert>}
                {!link ? (
                  pending && (
                    <div className="flex justify-center py-6">
                      <Spinner />
                    </div>
                  )
                ) : (
                  <>
                    <div className="flex gap-2">
                      <Input
                        readOnly
                        value={link.url}
                        aria-label={t("linkLabel")}
                        onFocus={(e) => e.currentTarget.select()}
                      />
                      <Button type="button" onClick={copy} className="shrink-0">
                        <Copy aria-hidden="true" />
                        {t("copy")}
                      </Button>
                    </div>
                    <Alert tone="info">
                      {t("expires", {
                        date: format.dateTime(new Date(link.expiresAt), { dateStyle: "long" }),
                      })}
                    </Alert>
                    <p className="text-fg-muted text-sm">{t("partnerWillSign")}</p>
                  </>
                )}
              </DialogBody>
              <DialogFooter>
                {error && (
                  <Button variant="secondary" onClick={generateLink} loading={pending}>
                    {t("retry")}
                  </Button>
                )}
                <Button variant="ghost" onClick={() => onOpenChange(false)}>
                  {tCommon("close")}
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
