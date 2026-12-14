"use client";

import type { CrmDelivery } from "@reffo/types";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  toast,
} from "@reffo/ui";
import { ChevronRight, RotateCw } from "lucide-react";
import { useFormatter } from "next-intl";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { retryCrmDeliveryAction } from "./actions";

const TRIGGERS: Record<CrmDelivery["trigger"], string> = {
  "deal.submitted": "Nouvelle affaire",
  test: "Test",
  retry: "Renvoi",
};

export function DeliveriesList({
  organizationId,
  deliveries,
  readOnly,
}: {
  organizationId: string;
  deliveries: CrmDelivery[];
  readOnly: boolean;
}) {
  const format = useFormatter();
  const router = useRouter();
  const [retrying, setRetrying] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  function retry(id: string) {
    setRetrying(id);
    startTransition(async () => {
      const result = await retryCrmDeliveryAction(organizationId, id);
      setRetrying(null);
      if (!result.ok) {
        toast.error(result.message);
        return;
      }
      if (result.data.status === "succeeded") toast.success("Renvoi réussi.");
      else toast.error(result.data.error ?? "Le renvoi a échoué.");
      router.refresh();
    });
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Derniers envois</CardTitle>
        <CardDescription>
          Les 20 dernières requêtes envoyées à votre CRM. En cas d&apos;échec, corrigez la
          configuration puis renvoyez.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {deliveries.length === 0 ? (
          <p className="text-fg-muted py-6 text-center text-sm">
            Aucun envoi pour le moment. Utilisez « Envoyer un test » pour vérifier la connexion.
          </p>
        ) : (
          <ul className="divide-border -mx-5 divide-y border-t sm:-mx-6">
            {deliveries.map((delivery) => (
              <li key={delivery.id}>
                <details className="group">
                  <summary className="hover:bg-surface-muted/60 flex cursor-pointer list-none flex-wrap items-center gap-x-3 gap-y-1 px-5 py-3 text-sm sm:px-6 [&::-webkit-details-marker]:hidden">
                    <ChevronRight
                      className="text-fg-subtle size-4 shrink-0 transition-transform group-open:rotate-90"
                      aria-hidden="true"
                    />
                    <Badge tone={delivery.status === "succeeded" ? "success" : "danger"} dot>
                      {delivery.status === "succeeded" ? "Réussi" : "Échec"}
                    </Badge>
                    <span className="font-medium">{TRIGGERS[delivery.trigger]}</span>
                    {delivery.dealReference && (
                      <span className="text-fg-muted">{delivery.dealReference}</span>
                    )}
                    <span className="text-fg-muted ml-auto text-xs whitespace-nowrap">
                      {delivery.httpStatus !== null && `HTTP ${delivery.httpStatus} · `}
                      {delivery.durationMs} ms ·{" "}
                      {format.dateTime(new Date(delivery.createdAt), {
                        dateStyle: "short",
                        timeStyle: "short",
                      })}
                    </span>
                  </summary>
                  <div className="flex flex-col gap-3 px-5 pb-4 sm:px-6 sm:pl-13">
                    {delivery.error && (
                      <p className="text-danger-fg text-sm font-medium">{delivery.error}</p>
                    )}
                    <div className="flex flex-col gap-1">
                      <span className="text-fg-muted text-xs font-medium">Contenu envoyé</span>
                      <pre className="bg-surface-muted rounded-control max-h-64 overflow-auto p-3 font-mono text-xs">
                        {JSON.stringify(delivery.requestBody, null, 2)}
                      </pre>
                    </div>
                    {delivery.responseExcerpt && (
                      <div className="flex flex-col gap-1">
                        <span className="text-fg-muted text-xs font-medium">Réponse du CRM</span>
                        <pre className="bg-surface-muted rounded-control max-h-40 overflow-auto p-3 font-mono text-xs break-all whitespace-pre-wrap">
                          {delivery.responseExcerpt}
                        </pre>
                      </div>
                    )}
                    <div className="flex flex-wrap gap-2">
                      {!readOnly && (
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          disabled={retrying !== null}
                          onClick={() => retry(delivery.id)}
                        >
                          <RotateCw aria-hidden="true" />
                          {retrying === delivery.id ? "Envoi…" : "Renvoyer"}
                        </Button>
                      )}
                      {delivery.dealId && (
                        <Button asChild variant="ghost" size="sm">
                          <Link href={`/o/${organizationId}/deals/${delivery.dealId}`}>
                            Voir l&apos;affaire
                          </Link>
                        </Button>
                      )}
                    </div>
                  </div>
                </details>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
