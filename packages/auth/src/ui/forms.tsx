"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Alert, Button, Checkbox, Field, Input, PasswordInput } from "@reffo/ui";
import {
  forgotPasswordSchema,
  resetPasswordSchema,
  signInSchema,
  signUpSchema,
} from "@reffo/validation";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition, type ReactNode } from "react";
import { Controller, useForm } from "react-hook-form";
import type { z } from "zod";
import type { FlowResult } from "../flows-types";

type Action<T> = (input: T) => Promise<FlowResult>;

function useFlow() {
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const run = (
    fn: () => Promise<FlowResult>,
    onSuccess: (result: Extract<FlowResult, { ok: true }>) => void,
  ) => {
    setError(null);
    startTransition(async () => {
      const result = await fn();
      if (result.ok) onSuccess(result);
      else setError(result.message);
    });
  };
  return { error, pending, run };
}

// ----------------------------------------------------------------- Sign in

export function SignInForm({
  action,
  next,
  forgotHref = "/forgot-password",
  signUpHref,
  notice,
}: {
  action: Action<z.input<typeof signInSchema>>;
  next: string;
  forgotHref?: string;
  signUpHref?: string;
  notice?: ReactNode;
}) {
  const t = useTranslations("auth.signIn");
  const router = useRouter();
  const { error, pending, run } = useFlow();
  const form = useForm({
    resolver: zodResolver(signInSchema),
    defaultValues: { email: "", password: "" },
  });
  const { errors } = form.formState;

  return (
    <form
      noValidate
      className="flex flex-col gap-4"
      onSubmit={form.handleSubmit((values) =>
        run(
          () => action(values),
          () => {
            router.replace(next);
            router.refresh();
          },
        ),
      )}
    >
      {notice}
      {error && <Alert tone="danger">{error}</Alert>}
      <Field label={t("email")} error={errors.email?.message}>
        <Input
          type="email"
          autoComplete="email"
          inputMode="email"
          autoFocus
          {...form.register("email")}
        />
      </Field>
      <Field
        label={t("password")}
        error={errors.password?.message}
        aside={
          <Link
            href={forgotHref}
            className="text-primary-fg-soft text-sm font-medium hover:underline"
          >
            {t("forgot")}
          </Link>
        }
      >
        <PasswordInput autoComplete="current-password" {...form.register("password")} />
      </Field>
      <Button type="submit" size="lg" block loading={pending} className="mt-2">
        {t("submit")}
      </Button>
      {signUpHref && (
        <p className="text-fg-muted text-center text-sm">
          {t("noAccount")}{" "}
          <Link href={signUpHref} className="text-primary-fg-soft font-medium hover:underline">
            {t("createAccount")}
          </Link>
        </p>
      )}
    </form>
  );
}

// ----------------------------------------------------------------- Sign up

export function SignUpForm({
  action,
  signInHref = "/sign-in",
  termsHref,
  privacyHref,
  checkEmailHref = "/check-email",
  signedInHref = "/",
}: {
  action: Action<z.input<typeof signUpSchema>>;
  signInHref?: string;
  termsHref: string;
  privacyHref: string;
  checkEmailHref?: string;
  /** Used when the project does not require e-mail confirmation. */
  signedInHref?: string;
}) {
  const t = useTranslations("auth.signUp");
  const router = useRouter();
  const { error, pending, run } = useFlow();
  const form = useForm({
    resolver: zodResolver(signUpSchema),
    defaultValues: { fullName: "", email: "", password: "", acceptTerms: false as unknown as true },
  });
  const { errors } = form.formState;
  const [fullName, email, password, acceptTerms] = form.watch([
    "fullName",
    "email",
    "password",
    "acceptTerms",
  ]);
  const requiredFilled =
    Boolean(fullName.trim()) && Boolean(email.trim()) && Boolean(password) && acceptTerms === true;

  return (
    <form
      noValidate
      className="flex flex-col gap-4"
      onSubmit={form.handleSubmit((values) =>
        run(
          () => action(values),
          (result) => {
            if (result.needsConfirmation === false) {
              router.replace(signedInHref);
              router.refresh();
            } else {
              router.push(`${checkEmailHref}?email=${encodeURIComponent(values.email)}`);
            }
          },
        ),
      )}
    >
      {error && <Alert tone="danger">{error}</Alert>}
      <Field label={t("fullName")} error={errors.fullName?.message}>
        <Input autoComplete="name" autoFocus {...form.register("fullName")} />
      </Field>
      <Field label={t("email")} error={errors.email?.message}>
        <Input type="email" autoComplete="email" inputMode="email" {...form.register("email")} />
      </Field>
      <Field label={t("password")} hint={t("passwordHint")} error={errors.password?.message}>
        <PasswordInput autoComplete="new-password" {...form.register("password")} />
      </Field>
      <div className="flex flex-col gap-1.5">
        <div className="flex items-start gap-3">
          <Controller
            control={form.control}
            name="acceptTerms"
            render={({ field }) => (
              <Checkbox
                id="acceptTerms"
                className="mt-0.5"
                checked={field.value === true}
                onCheckedChange={(v) => field.onChange(v === true)}
                aria-invalid={errors.acceptTerms ? true : undefined}
                aria-describedby={errors.acceptTerms ? "acceptTerms-error" : undefined}
              />
            )}
          />
          <label htmlFor="acceptTerms" className="text-fg-muted text-sm">
            {t.rich("acceptTerms", {
              terms: (chunks) => (
                <a
                  href={termsHref}
                  target="_blank"
                  rel="noreferrer"
                  className="text-fg font-medium underline"
                >
                  {chunks}
                </a>
              ),
              privacy: (chunks) => (
                <a
                  href={privacyHref}
                  target="_blank"
                  rel="noreferrer"
                  className="text-fg font-medium underline"
                >
                  {chunks}
                </a>
              ),
            })}
          </label>
        </div>
        {errors.acceptTerms && (
          <p id="acceptTerms-error" role="alert" className="text-danger-fg text-xs font-medium">
            {errors.acceptTerms.message}
          </p>
        )}
      </div>
      <Button
        type="submit"
        size="lg"
        block
        loading={pending}
        disabled={!requiredFilled}
        className="mt-2"
      >
        {t("submit")}
      </Button>
      <p className="text-fg-muted text-center text-sm">
        {t("hasAccount")}{" "}
        <Link href={signInHref} className="text-primary-fg-soft font-medium hover:underline">
          {t("signIn")}
        </Link>
      </p>
    </form>
  );
}

// ------------------------------------------------------------- Check email

export function ResendConfirmationButton({
  action,
  email,
}: {
  action: Action<{ email: string }>;
  email: string;
}) {
  const t = useTranslations("auth.checkEmail");
  const { error, pending, run } = useFlow();
  const [sent, setSent] = useState(false);
  return (
    <div className="flex flex-col gap-3">
      {error && <Alert tone="danger">{error}</Alert>}
      {sent && <Alert tone="success">{t("resent")}</Alert>}
      <Button
        variant="secondary"
        block
        loading={pending}
        disabled={sent || !email}
        onClick={() =>
          run(
            () => action({ email }),
            () => setSent(true),
          )
        }
      >
        {t("resend")}
      </Button>
    </div>
  );
}

// ---------------------------------------------------------- Forgot / reset

export function ForgotPasswordForm({
  action,
}: {
  action: Action<z.input<typeof forgotPasswordSchema>>;
}) {
  const t = useTranslations("auth.forgot");
  const tSignIn = useTranslations("auth.signIn");
  const { error, pending, run } = useFlow();
  const [sent, setSent] = useState(false);
  const form = useForm({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: "" },
  });

  if (sent) return <Alert tone="success">{t("sent")}</Alert>;
  return (
    <form
      noValidate
      className="flex flex-col gap-4"
      onSubmit={form.handleSubmit((values) =>
        run(
          () => action(values),
          () => setSent(true),
        ),
      )}
    >
      {error && <Alert tone="danger">{error}</Alert>}
      <Field label={tSignIn("email")} error={form.formState.errors.email?.message}>
        <Input type="email" autoComplete="email" autoFocus {...form.register("email")} />
      </Field>
      <Button type="submit" size="lg" block loading={pending}>
        {t("submit")}
      </Button>
    </form>
  );
}

export function ResetPasswordForm({
  action,
  doneHref = "/sign-in?notice=password_updated",
}: {
  action: Action<z.input<typeof resetPasswordSchema>>;
  doneHref?: string;
}) {
  const t = useTranslations("auth.reset");
  const router = useRouter();
  const { error, pending, run } = useFlow();
  const form = useForm({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { password: "", confirm: "" },
  });
  const { errors } = form.formState;

  return (
    <form
      noValidate
      className="flex flex-col gap-4"
      onSubmit={form.handleSubmit((values) =>
        run(
          () => action(values),
          () => router.replace(doneHref),
        ),
      )}
    >
      {error && <Alert tone="danger">{error}</Alert>}
      <Field label={t("password")} error={errors.password?.message}>
        <PasswordInput autoComplete="new-password" autoFocus {...form.register("password")} />
      </Field>
      <Field label={t("confirm")} error={errors.confirm?.message}>
        <PasswordInput autoComplete="new-password" {...form.register("confirm")} />
      </Field>
      <Button type="submit" size="lg" block loading={pending}>
        {t("submit")}
      </Button>
    </form>
  );
}

// --------------------------------------------------------------------- MFA

export function TotpForm({
  action,
  factorId,
  next,
}: {
  action: Action<{ factorId: string; code: string }>;
  factorId: string;
  next: string;
}) {
  const t = useTranslations("auth.mfa");
  const router = useRouter();
  const { error, pending, run } = useFlow();
  const [code, setCode] = useState("");

  return (
    <form
      noValidate
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        run(
          () => action({ factorId, code }),
          () => {
            router.replace(next);
            router.refresh();
          },
        );
      }}
    >
      {error && <Alert tone="danger">{error}</Alert>}
      <Field label={t("code")}>
        <Input
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="[0-9]{6}"
          maxLength={6}
          autoFocus
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
          className="tabular text-center text-lg tracking-[0.4em]"
        />
      </Field>
      <Button type="submit" size="lg" block loading={pending} disabled={code.length !== 6}>
        {t("submit")}
      </Button>
    </form>
  );
}
