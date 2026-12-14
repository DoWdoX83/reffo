"use client";

import type { CrmIntegration } from "@reffo/types";
import {
  Alert,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Checkbox,
  ConfirmDialog,
  Field,
  IconButton,
  Input,
  Label,
  PasswordInput,
  Select,
  toast,
} from "@reffo/ui";
import {
  buildCrmPayload,
  crmIntegrationSchema,
  MAX_CRM_FIELDS,
  type CrmFieldSource,
} from "@reffo/validation";
import { KeyRound, Plus, Send, Sparkles, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import {
  deleteCrmIntegrationAction,
  saveCrmIntegrationAction,
  testCrmIntegrationAction,
} from "./actions";
import { FIELD_LABELS, FIELD_OPTIONS, RECOMMENDED_FIELDS, SAMPLE_VALUES } from "./fields";

type Row = { id: number; source: CrmFieldSource; key: string };
type TokenMode = "keep" | "replace" | "remove";

let nextId = 0;
const toRows = (fields: { source: string; key: string }[]): Row[] =>
  fields.map((f) => ({ id: nextId++, source: f.source as CrmFieldSource, key: f.key }));

export function CrmIntegrationForm({
  organizationId,
  integration,
  readOnly,
}: {
  organizationId: string;
  integration: CrmIntegration | null;
  readOnly: boolean;
}) {
  const router = useRouter();
  const [saved, setSaved] = useState(integration);
  const [enabled, setEnabled] = useState(integration?.enabled ?? true);
  const [endpointUrl, setEndpointUrl] = useState(integration?.endpointUrl ?? "");
  const [tokenMode, setTokenMode] = useState<TokenMode>(integration?.hasToken ? "keep" : "replace");
  const [token, setToken] = useState("");
  const [rows, setRows] = useState<Row[]>(() =>
    toRows(integration?.fieldMapping.length ? integration.fieldMapping : RECOMMENDED_FIELDS),
  );
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, startSaving] = useTransition();
  const [testing, startTesting] = useTransition();

  const mapping = rows.map(({ source, key }) => ({ source, key: key.trim() }));
  const preview = useMemo(
    () =>
      JSON.stringify(
        buildCrmPayload(
          mapping.filter((m) => m.key),
          SAMPLE_VALUES,
        ),
        null,
        2,
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [JSON.stringify(mapping)],
  );

  const input = {
    enabled,
    endpointUrl: endpointUrl.trim(),
    token: tokenMode === "replace" && token.trim() ? token.trim() : undefined,
    removeToken: tokenMode === "remove" || undefined,
    fieldMapping: mapping,
  };
  const dirty =
    !saved ||
    saved.enabled !== input.enabled ||
    saved.endpointUrl !== input.endpointUrl ||
    input.token !== undefined ||
    !!input.removeToken ||
    saved.fieldMapping.length !== input.fieldMapping.length ||
    saved.fieldMapping.some(
      (f, i) => f.source !== input.fieldMapping[i]?.source || f.key !== input.fieldMapping[i]?.key,
    );

  const updateRow = (id: number, patch: Partial<Row>) =>
    setRows((current) => current.map((r) => (r.id === id ? { ...r, ...patch } : r)));

  function addField() {
    const used = new Set(rows.map((r) => r.source));
    const source = FIELD_OPTIONS.find((o) => !used.has(o.value))?.value ?? "prospect.name";
    setRows((current) => [...current, { id: nextId++, source, key: "" }]);
  }

  function save() {
    const parsed = crmIntegrationSchema.safeParse(input);
    if (!parsed.success) {
      const next: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const path = issue.path.join(".");
        if (!next[path]) next[path] = issue.message;
      }
      setErrors(next);
      toast.error("Certaines informations sont à corriger.");
      return;
    }
    setErrors({});
    startSaving(async () => {
      const result = await saveCrmIntegrationAction(organizationId, parsed.data);
      if (!result.ok) {
        setErrors(result.fieldErrors ?? {});
        toast.error(result.message);
        return;
      }
      setSaved(result.data);
      setToken("");
      setTokenMode(result.data.hasToken ? "keep" : "replace");
      toast.success("Intégration enregistrée.");
      router.refresh();
    });
  }

  function test() {
    startTesting(async () => {
      const result = await testCrmIntegrationAction(organizationId);
      if (!result.ok) {
        toast.error(result.message);
        return;
      }
      if (result.data.status === "succeeded") {
        toast.success(`Test réussi : votre CRM a répondu ${result.data.httpStatus}.`);
      } else {
        toast.error(result.data.error ?? "Le test a échoué.");
      }
      router.refresh();
    });
  }

  async function remove() {
    const result = await deleteCrmIntegrationAction(organizationId);
    if (!result.ok) {
      toast.error(result.message);
      return;
    }
    setSaved(null);
    setEndpointUrl("");
    setToken("");
    setTokenMode("replace");
    setRows(toRows(RECOMMENDED_FIELDS));
    toast.success("Intégration supprimée.");
    router.refresh();
  }

  const disabled = readOnly || saving;

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex flex-col gap-1">
            <CardTitle>Connexion à votre CRM</CardTitle>
            <CardDescription>
              Dès qu&apos;un apporteur transmet une affaire, Reffo envoie une requête POST à votre
              CRM avec les champs ci-dessous.
            </CardDescription>
          </div>
          {saved && (
            <span
              className={
                saved.enabled
                  ? "bg-success-soft text-success-fg rounded-pill px-2.5 py-0.5 text-xs font-medium"
                  : "bg-surface-muted text-fg-muted rounded-pill px-2.5 py-0.5 text-xs font-medium"
              }
            >
              {saved.enabled ? "Actif" : "En pause"}
            </span>
          )}
        </div>
      </CardHeader>
      <CardContent className="flex flex-col gap-8">
        {readOnly && (
          <Alert tone="info">Votre abonnement ne permet pas de modifier cette intégration.</Alert>
        )}

        <section className="flex flex-col gap-5">
          <Field
            label="URL de réception (POST)"
            hint="L'adresse de votre CRM (ou de Zapier, Make, n8n…) qui recevra les affaires."
            error={errors.endpointUrl}
          >
            <Input
              type="url"
              inputMode="url"
              placeholder="https://api.votre-crm.com/leads"
              value={endpointUrl}
              onChange={(e) => setEndpointUrl(e.target.value)}
              disabled={disabled}
              autoComplete="off"
              spellCheck={false}
            />
          </Field>

          {tokenMode === "keep" && saved?.hasToken ? (
            <div className="flex flex-col gap-1.5">
              <Label>Jeton d&apos;authentification (Bearer)</Label>
              <div className="border-border bg-surface-muted rounded-control flex flex-wrap items-center gap-3 border px-3.5 py-2.5 text-sm">
                <KeyRound className="text-fg-muted size-4" aria-hidden="true" />
                <span className="font-mono">{saved.tokenHint ?? "••••"}</span>
                <span className="text-fg-muted">Jeton enregistré et chiffré</span>
                <div className="ml-auto flex gap-1">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={disabled}
                    onClick={() => setTokenMode("replace")}
                  >
                    Remplacer
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={disabled}
                    onClick={() => setTokenMode("remove")}
                  >
                    Retirer
                  </Button>
                </div>
              </div>
            </div>
          ) : tokenMode === "remove" ? (
            <Alert
              tone="warning"
              action={
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setTokenMode("keep")}
                >
                  Annuler
                </Button>
              }
            >
              Le jeton sera retiré à l&apos;enregistrement : les requêtes partiront sans en-tête
              Authorization.
            </Alert>
          ) : (
            <Field
              label="Jeton d'authentification (Bearer)"
              optional
              hint={
                <>
                  Envoyé dans l&apos;en-tête{" "}
                  <code className="font-mono">Authorization: Bearer …</code>. Il est chiffré et ne
                  sera plus jamais affiché.
                  {saved?.hasToken && (
                    <>
                      {" "}
                      <button
                        type="button"
                        className="text-primary-fg-soft font-medium hover:underline"
                        onClick={() => {
                          setToken("");
                          setTokenMode("keep");
                        }}
                      >
                        Garder le jeton actuel
                      </button>
                    </>
                  )}
                </>
              }
              error={errors.token}
            >
              <PasswordInput
                placeholder="sk_live_…"
                value={token}
                onChange={(e) => setToken(e.target.value)}
                disabled={disabled}
                autoComplete="new-password"
                spellCheck={false}
              />
            </Field>
          )}

          <label className="flex items-start gap-3 text-sm">
            <Checkbox
              checked={enabled}
              onCheckedChange={(v) => setEnabled(v === true)}
              disabled={disabled}
              className="mt-0.5"
            />
            <span className="flex flex-col gap-0.5">
              <span className="font-medium">Envoyer automatiquement les nouvelles affaires</span>
              <span className="text-fg-muted">
                Décochez pour mettre l&apos;envoi en pause sans perdre la configuration.
              </span>
            </span>
          </label>
        </section>

        <section className="flex flex-col gap-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div className="flex flex-col gap-0.5">
              <h3 className="font-semibold">Champs envoyés</h3>
              <p className="text-fg-muted text-sm">
                Choisissez l&apos;information Reffo et le nom du champ attendu par votre CRM.
                Utilisez un point pour imbriquer : <code className="font-mono">contact.email</code>.
              </p>
            </div>
            {rows.length === 0 && !disabled && (
              <Button
                type="button"
                variant="soft"
                size="sm"
                onClick={() => setRows(toRows(RECOMMENDED_FIELDS))}
              >
                <Sparkles aria-hidden="true" />
                Champs recommandés
              </Button>
            )}
          </div>

          {errors.fieldMapping && (
            <p role="alert" className="text-danger-fg text-sm font-medium">
              {errors.fieldMapping}
            </p>
          )}

          {rows.length > 0 && (
            <div className="flex flex-col gap-3">
              <div className="text-fg-muted hidden grid-cols-[minmax(0,1fr)_minmax(0,1fr)_2.5rem] gap-3 text-xs font-medium sm:grid">
                <span>Information Reffo</span>
                <span>Nom du champ dans votre CRM</span>
              </div>
              <ul className="flex flex-col gap-3">
                {rows.map((row, index) => {
                  const error = errors[`fieldMapping.${index}.key`];
                  return (
                    <li
                      key={row.id}
                      className="border-border grid grid-cols-[minmax(0,1fr)_2.5rem] gap-2 border-b pb-3 last:border-b-0 last:pb-0 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_2.5rem] sm:gap-3 sm:border-b-0 sm:pb-0"
                    >
                      <Select
                        aria-label="Information Reffo"
                        value={row.source}
                        onValueChange={(v) => updateRow(row.id, { source: v as CrmFieldSource })}
                        options={FIELD_OPTIONS}
                        disabled={disabled}
                        className="col-start-1"
                      />
                      <div className="col-start-1 flex flex-col gap-1 sm:col-start-2 sm:row-start-1">
                        <Input
                          aria-label={`Nom du champ pour ${FIELD_LABELS[row.source]}`}
                          aria-invalid={error ? true : undefined}
                          placeholder="nom_du_champ"
                          value={row.key}
                          onChange={(e) => updateRow(row.id, { key: e.target.value })}
                          disabled={disabled}
                          autoComplete="off"
                          spellCheck={false}
                          className="font-mono"
                        />
                        {error && (
                          <p role="alert" className="text-danger-fg text-xs font-medium">
                            {error}
                          </p>
                        )}
                      </div>
                      <IconButton
                        label="Retirer ce champ"
                        className="col-start-2 row-span-2 row-start-1 self-start sm:col-start-3 sm:row-span-1"
                        disabled={disabled}
                        onClick={() => setRows((current) => current.filter((r) => r.id !== row.id))}
                      >
                        <Trash2 />
                      </IconButton>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          {!disabled && rows.length < MAX_CRM_FIELDS && (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              className="w-fit"
              onClick={addField}
            >
              <Plus aria-hidden="true" />
              Ajouter un champ
            </Button>
          )}
        </section>

        <section className="flex flex-col gap-2">
          <h3 className="font-semibold">Aperçu de la requête</h3>
          <p className="text-fg-muted text-sm">Exemple avec une affaire fictive.</p>
          <pre className="bg-fg text-fg-inverse rounded-control max-h-96 overflow-auto p-4 font-mono text-xs leading-relaxed">
            <span className="text-fg-subtle">
              {`POST ${input.endpointUrl || "https://api.votre-crm.com/leads"}\nContent-Type: application/json\n`}
              {(tokenMode === "replace" && token.trim()) ||
              (tokenMode === "keep" && saved?.hasToken)
                ? "Authorization: Bearer ••••••••\n"
                : ""}
              {
                "X-Reffo-Event: deal.submitted\nIdempotency-Key: deal.submitted:<id de l'affaire>\n\n"
              }
            </span>
            {preview}
          </pre>
        </section>

        {!readOnly && (
          <div className="border-border flex flex-col-reverse gap-3 border-t pt-5 sm:flex-row sm:items-center">
            {saved && (
              <ConfirmDialog
                trigger={
                  <Button type="button" variant="ghost" className="text-danger-fg sm:mr-auto">
                    <Trash2 aria-hidden="true" />
                    Supprimer l&apos;intégration
                  </Button>
                }
                title="Supprimer l'intégration CRM ?"
                description="La configuration, le jeton et l'historique des envois seront effacés. Les nouvelles affaires ne seront plus envoyées."
                confirmLabel="Supprimer"
                tone="danger"
                onConfirm={remove}
              />
            )}
            <div className="flex flex-col-reverse gap-3 sm:ml-auto sm:flex-row">
              <Button
                type="button"
                variant="secondary"
                onClick={test}
                disabled={!saved || dirty || testing || saving}
                title={dirty ? "Enregistrez vos modifications avant de tester." : undefined}
              >
                <Send aria-hidden="true" />
                {testing ? "Envoi…" : "Envoyer un test"}
              </Button>
              <Button type="button" onClick={save} disabled={saving || !dirty}>
                {saving ? "Enregistrement…" : "Enregistrer"}
              </Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
