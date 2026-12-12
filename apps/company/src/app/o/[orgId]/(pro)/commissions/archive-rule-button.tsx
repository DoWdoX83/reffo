"use client";

import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  toast,
} from "@reffo/ui";
import { Archive } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { archiveCommissionRuleAction } from "./actions";

export function ArchiveRuleButton({
  organizationId,
  ruleId,
  name,
}: {
  organizationId: string;
  ruleId: string;
  name: string;
}) {
  const t = useTranslations("commissions");
  const tCommon = useTranslations("common");
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();

  const archive = () =>
    startTransition(async () => {
      const result = await archiveCommissionRuleAction(organizationId, ruleId);
      if (!result.ok) {
        toast.error(result.message);
        return;
      }
      toast.success(t("archived"));
      setOpen(false);
    });

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="ghost" size="sm">
          <Archive aria-hidden="true" />
          {t("archive")}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("archiveTitle", { name })}</DialogTitle>
          <DialogDescription>{t("archiveDescription")}</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="ghost" onClick={() => setOpen(false)}>
            {tCommon("cancel")}
          </Button>
          <Button variant="danger" onClick={archive} loading={pending}>
            {t("archive")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
