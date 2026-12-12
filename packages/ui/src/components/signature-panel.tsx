"use client";

import type { SignatureChallenge } from "@reffo/types";
import { PenLine } from "lucide-react";
import { useState, useTransition } from "react";
import { Alert } from "./alert";
import { Button } from "./button";
import { Checkbox } from "./checkbox";
import { Field } from "./field";
import { Input } from "./input";

type Result<T> = { ok: true; data: T } | { ok: false; message: string };

/**
 * Advanced electronic signature step: explicit consent, then a one-time code sent to the
 * signer's e-mail, then confirmation.
 */
export function SignaturePanel({
  requestCode,
  sign,
  onSigned,
  consentLabel,
  submitLabel = "Signer le contrat",
}: {
  requestCode: () => Promise<Result<SignatureChallenge>>;
  sign: (code: string) => Promise<Result<unknown>>;
  onSigned: () => void;
  consentLabel: string;
  submitLabel?: string;
}) {
  const [consent, setConsent] = useState(false);
  const [challenge, setChallenge] = useState<SignatureChallenge | null>(null);
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [requesting, startRequest] = useTransition();
  const [signing, startSign] = useTransition();

  const askCode = () => {
    setError(null);
    startRequest(async () => {
      const result = await requestCode();
      if (!result.ok) {
        setError(result.message);
        return;
      }
      setChallenge(result.data);
      setCode("");
    });
  };

  const submit = () => {
    setError(null);
    startSign(async () => {
      const result = await sign(code);
      if (!result.ok) {
        setError(result.message);
        return;
      }
      onSigned();
    });
  };

  return (
    <div className="flex flex-col gap-4">
      {error && <Alert tone="danger">{error}</Alert>}
      <label className="flex items-start gap-3 text-sm">
        <Checkbox
          checked={consent}
          onCheckedChange={(v) => setConsent(v === true)}
          disabled={signing}
          className="mt-0.5"
        />
        <span className="text-fg-muted">{consentLabel}</span>
      </label>

      {!challenge ? (
        <Button onClick={askCode} loading={requesting} disabled={!consent}>
          <PenLine aria-hidden="true" />
          Recevoir mon code de signature
        </Button>
      ) : (
        <div className="flex flex-col gap-3">
          <Alert tone="info">
            Un code à 6 chiffres a été envoyé à {challenge.emailHint}. Il est valable 10 minutes.
          </Alert>
          {challenge.devCode && (
            <Alert tone="warning">
              Environnement local : l&apos;e-mail n&apos;a pas pu être envoyé. Code :{" "}
              <strong className="font-mono">{challenge.devCode}</strong>
            </Alert>
          )}
          <Field label="Code de signature">
            <Input
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
              inputMode="numeric"
              autoComplete="one-time-code"
              placeholder="123456"
              className="font-mono tracking-[0.4em]"
            />
          </Field>
          <div className="flex flex-wrap gap-2">
            <Button
              onClick={submit}
              loading={signing}
              disabled={!consent || code.length !== 6}
              className="flex-1"
            >
              <PenLine aria-hidden="true" />
              {submitLabel}
            </Button>
            <Button variant="ghost" onClick={askCode} loading={requesting} disabled={signing}>
              Renvoyer le code
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
