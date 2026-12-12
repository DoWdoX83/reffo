"use client";

import { Button, EmptyState } from "@reffo/ui";
import { TriangleAlert } from "lucide-react";

export default function ErrorPage({
  error,
  reset, 
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main className="flex min-h-[60dvh] items-center justify-center px-4">
      <EmptyState
        icon={TriangleAlert}
        title="Une erreur est survenue"
        description={error.digest ? `Référence : ${error.digest}` : "Réessayez dans un instant."}
        action={<Button onClick={reset}>Réessayer</Button>}
      />
    </main>
  );
}
