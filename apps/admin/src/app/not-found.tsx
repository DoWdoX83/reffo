import { Button, EmptyState, Logo } from "@reffo/ui";
import { SearchX } from "lucide-react";
import Link from "next/link";

export default function NotFound() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-6 px-4">
      <Logo />
      <EmptyState
        icon={SearchX}
        title="Page introuvable"
        description="Cette page n'existe pas ou vous n'y avez pas accès."
        action={
          <Button asChild>
            <Link href="/">Retour à l&apos;accueil</Link>
          </Button>
        }
      />
    </main>
  );
}
