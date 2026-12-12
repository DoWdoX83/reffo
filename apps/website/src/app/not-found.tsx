import { Button } from "@reffo/ui";
import Link from "next/link";
import { Container } from "@/components/layout";

export default function NotFound() {
  return (
    <Container className="flex flex-col items-center gap-6 py-24 text-center sm:py-32">
      <p className="text-brand text-sm font-semibold">Erreur 404</p>
      <h1 className="text-fg text-4xl font-bold tracking-[-0.03em]">Cette page n&apos;existe pas</h1>
      <p className="text-fg-muted max-w-md text-lg">
        Le lien est peut-être ancien, ou la page a été déplacée. Ces pages pourraient vous aider :
      </p>
      <div className="flex flex-wrap justify-center gap-3">
        <Button asChild>
          <Link href="/">Accueil</Link>
        </Button>
        <Button asChild variant="secondary">
          <Link href="/fonctionnalites">Fonctionnalités</Link>
        </Button>
        <Button asChild variant="secondary">
          <Link href="/guides">Guides</Link>
        </Button>
      </div>
    </Container>
  );
}
