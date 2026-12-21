"use client";

import {
  Button,
  Checkbox,
  Dialog,
  DialogBody,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  Field,
  Input,
  toast,
} from "@reffo/ui";
import type { ProspectVariant, ProspectingCampaign } from "@reffo/types";
import { Pencil, Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import {
  createProspectingCampaignAction,
  updateProspectingCampaignAction,
} from "@/lib/prospecting-actions";

/** A and B are retired: only shown for a campaign that still uses them. */
const VARIANTS: ProspectVariant[] = ["C", "D", "E"];

/** Next Monday (Europe/Paris calendar is close enough for a default). */
function nextMonday() {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + ((8 - d.getUTCDay()) % 7 || 7));
  return d.toISOString().slice(0, 10);
}

export function CampaignFormDialog({ campaign }: { campaign?: ProspectingCampaign }) {
  const t = useTranslations("admin.prospecting.campaigns");
  const tc = useTranslations("admin.prospecting.campaign");
  const tp = useTranslations("admin.prospecting");
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [variants, setVariants] = useState<ProspectVariant[]>(campaign?.variants ?? VARIANTS);
  const [autoApprove, setAutoApprove] = useState(campaign?.autoApprove ?? false);
  const [pending, start] = useTransition();

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const num = (key: string) => Number(form.get(key));
    const input = {
      name: String(form.get("name") ?? "").trim(),
      startsOn: String(form.get("startsOn") ?? ""),
      workingDaysCount: num("workingDaysCount"),
      dailyLimit: num("dailyLimit"),
      totalLimit: num("totalLimit"),
      sectorQuotas: { insurance: num("insurance"), credit: num("credit") },
      rampUp: String(form.get("rampUp") ?? "")
        .split(/[,;\s]+/)
        .filter(Boolean)
        .map(Number),
      variants,
      autoApprove,
    };
    start(async () => {
      const result = campaign
        ? await updateProspectingCampaignAction(campaign.id, input)
        : await createProspectingCampaignAction({ ...input, slug: String(form.get("slug") ?? "").trim() });
      if (!result.ok) {
        setErrors(result.fieldErrors ?? {});
        if (!result.fieldErrors) toast.error(result.message);
        return;
      }
      setErrors({});
      setOpen(false);
      toast.success(campaign ? tc("saved") : t("created"));
      if (!campaign && result.data) router.push(`/prospecting/campaigns/${result.data.id}`);
      else router.refresh();
    });
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {campaign ? (
          <Button variant="secondary">
            <Pencil aria-hidden="true" />
            {tc("edit")}
          </Button>
        ) : (
          <Button>
            <Plus aria-hidden="true" />
            {t("new")}
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="max-w-2xl">
        <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
          <DialogHeader>
            <DialogTitle>{campaign ? campaign.name : t("new")}</DialogTitle>
          </DialogHeader>
          <DialogBody className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label={t("form.name")} error={errors.name}>
              <Input name="name" required maxLength={120} defaultValue={campaign?.name ?? "Pilote courtiers"} />
            </Field>
            {!campaign && (
              <Field label={t("form.slug")} hint={t("form.slugHint")} error={errors.slug}>
                <Input name="slug" required maxLength={50} defaultValue="pilote-courtiers" pattern="[a-z0-9][a-z0-9-]{1,48}[a-z0-9]" />
              </Field>
            )}
            <Field label={t("form.startsOn")} error={errors.startsOn}>
              <Input name="startsOn" type="date" required defaultValue={campaign?.startsOn ?? nextMonday()} />
            </Field>
            <Field label={t("form.workingDays")} error={errors.workingDaysCount}>
              <Input name="workingDaysCount" type="number" min={1} max={60} required defaultValue={campaign?.workingDaysCount ?? 5} />
            </Field>
            <Field label={t("form.dailyLimit")} error={errors.dailyLimit}>
              <Input name="dailyLimit" type="number" min={1} max={500} required defaultValue={campaign?.dailyLimit ?? 50} />
            </Field>
            <Field label={t("form.totalLimit")} error={errors.totalLimit}>
              <Input name="totalLimit" type="number" min={1} max={5000} required defaultValue={campaign?.totalLimit ?? 250} />
            </Field>
            <Field label={t("form.insurance")} error={errors["sectorQuotas.insurance"]}>
              <Input name="insurance" type="number" min={0} max={500} required defaultValue={campaign?.sectorQuotas.insurance ?? 25} />
            </Field>
            <Field label={t("form.credit")} error={errors["sectorQuotas.credit"]}>
              <Input name="credit" type="number" min={0} max={500} required defaultValue={campaign?.sectorQuotas.credit ?? 25} />
            </Field>
            <Field label={t("form.rampUp")} hint={t("form.rampUpHint")} error={errors.rampUp} className="sm:col-span-2">
              <Input name="rampUp" required defaultValue={(campaign?.rampUp ?? [10, 20, 35, 50, 50]).join(", ")} />
            </Field>
            <fieldset className="flex flex-col gap-2 sm:col-span-2">
              <legend className="mb-1 text-sm font-medium">{t("form.variants")}</legend>
              {[...new Set([...(campaign?.variants ?? []), ...VARIANTS])].sort().map((v) => (
                <label key={v} className="flex items-center gap-2 text-sm">
                  <Checkbox
                    checked={variants.includes(v)}
                    onCheckedChange={(checked) =>
                      setVariants((list) => (checked ? [...new Set([...list, v])].sort() : list.filter((x) => x !== v)))
                    }
                  />
                  {tp(`variant.${v}`)}
                </label>
              ))}
              {errors.variants && <p className="text-danger-fg text-xs">{errors.variants}</p>}
            </fieldset>
            <label className="flex items-start gap-2 text-sm sm:col-span-2">
              <Checkbox checked={autoApprove} onCheckedChange={(c) => setAutoApprove(c === true)} className="mt-0.5" />
              {t("form.autoApprove")}
            </label>
          </DialogBody>
          <DialogFooter>
            <Button type="submit" loading={pending}>
              {campaign ? t("form.save") : t("form.create")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
