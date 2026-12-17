"use client";

import {
  Alert,
  Button,
  Checkbox,
  ConfirmDialog,
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  toast,
} from "@reffo/ui";
import type { CampaignStatus } from "@reffo/types";
import { FlaskConical, Pause, Play, Rocket, Square } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { transitionProspectingCampaignAction } from "@/lib/prospecting-actions";

type Action = "simulate" | "activate" | "pause" | "resume" | "stop";

function useTransitionAction(campaignId: string) {
  const t = useTranslations("admin.prospecting.campaign");
  const router = useRouter();
  return async (action: Action, confirm?: boolean) => {
    const result = await transitionProspectingCampaignAction(campaignId, { action, confirm });
    if (!result.ok) {
      toast.error(result.message);
      return false;
    }
    toast.success(t("done"));
    router.refresh();
    return true;
  };
}

/** Real sending always needs an explicit confirmation and every prerequisite. */
function GoLiveDialog({
  campaignId,
  action,
  blockers,
  hours,
}: {
  campaignId: string;
  action: "activate" | "resume";
  blockers: string[];
  hours: { start: number; end: number };
}) {
  const t = useTranslations("admin.prospecting.campaign");
  const run = useTransitionAction(campaignId);
  const [open, setOpen] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [pending, start] = useTransition();

  return (
    <Dialog open={open} onOpenChange={(o) => !pending && setOpen(o)}>
      <DialogTrigger asChild>
        <Button>
          {action === "activate" ? <Rocket aria-hidden="true" /> : <Play aria-hidden="true" />}
          {t(action)}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("activateTitle")}</DialogTitle>
          <DialogDescription>{t("activateDescription", hours)}</DialogDescription>
        </DialogHeader>
        <DialogBody className="flex flex-col gap-4">
          {blockers.length > 0 && (
            <Alert tone="danger" title={t("blockers")}>
              <ul className="list-disc pl-4">
                {blockers.map((b) => (
                  <li key={b}>{b}</li>
                ))}
              </ul>
            </Alert>
          )}
          <label className="flex items-start gap-2 text-sm">
            <Checkbox
              checked={confirmed}
              onCheckedChange={(c) => setConfirmed(c === true)}
              disabled={blockers.length > 0}
              className="mt-0.5"
            />
            {t("confirm")}
          </label>
        </DialogBody>
        <DialogFooter>
          <Button
            disabled={!confirmed || blockers.length > 0}
            loading={pending}
            onClick={() =>
              start(async () => {
                if (await run(action, true)) setOpen(false);
              })
            }
          >
            {t(action)}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function CampaignTransitions({
  campaignId,
  status,
  activated,
  blockers,
  hours,
}: {
  campaignId: string;
  status: CampaignStatus;
  activated: boolean;
  blockers: string[];
  hours: { start: number; end: number };
}) {
  const t = useTranslations("admin.prospecting.campaign");
  const run = useTransitionAction(campaignId);
  const [pending, start] = useTransition();

  return (
    <>
      {status === "draft" && (
        <ConfirmDialog
          trigger={
            <Button variant="secondary">
              <FlaskConical aria-hidden="true" />
              {t("simulate")}
            </Button>
          }
          title={t("simulate")}
          description={t("simulateDescription")}
          confirmLabel={t("simulate")}
          onConfirm={() => run("simulate")}
        />
      )}
      {(status === "draft" || status === "simulation") && (
        <GoLiveDialog campaignId={campaignId} action="activate" blockers={blockers} hours={hours} />
      )}
      {(status === "running" || status === "simulation") && (
        <Button variant="secondary" loading={pending} onClick={() => start(async () => void (await run("pause")))}>
          <Pause aria-hidden="true" />
          {t("pause")}
        </Button>
      )}
      {status === "paused" &&
        (activated ? (
          <GoLiveDialog campaignId={campaignId} action="resume" blockers={blockers} hours={hours} />
        ) : (
          <Button loading={pending} onClick={() => start(async () => void (await run("resume")))}>
            <Play aria-hidden="true" />
            {t("resume")}
          </Button>
        ))}
      {["simulation", "running", "paused"].includes(status) && (
        <ConfirmDialog
          tone="danger"
          trigger={
            <Button variant="secondary">
              <Square aria-hidden="true" />
              {t("stop")}
            </Button>
          }
          title={t("stopTitle")}
          description={t("stopDescription")}
          confirmLabel={t("stop")}
          onConfirm={() => run("stop")}
        />
      )}
    </>
  );
}
