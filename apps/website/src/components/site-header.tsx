import { Button, Logo } from "@reffo/ui";
import { Menu, X } from "lucide-react";
import Link from "next/link";
import { links } from "@/lib/site";
import { Container } from "./layout";

const NAV = [
  { href: "/fonctionnalites", label: "Fonctionnalités" },
  { href: "/solutions", label: "Secteurs" },
  { href: "/tarifs", label: "Tarifs" },
  { href: "/guides", label: "Guides" },
  { href: "/outils/calculateur-commission-apporteur", label: "Calculateur" },
];

export function SiteHeader() {
  return (
    <header className="border-border/70 bg-background/85 sticky top-0 z-40 border-b backdrop-blur">
      <Container className="flex h-16 items-center gap-6">
        <Link href="/" aria-label="Reffo, accueil" className="rounded-control">
          <Logo />
        </Link>

        <nav aria-label="Navigation principale" className="hidden lg:block">
          <ul className="flex items-center gap-1">
            {NAV.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  className="text-fg-muted hover:text-fg hover:bg-surface-muted rounded-control px-3 py-2 text-sm font-medium transition-colors"
                >
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <div className="ml-auto hidden items-center gap-2 sm:flex">
          <Button asChild variant="ghost">
            <a href={links.signIn}>Se connecter</a>
          </Button>
          <Button asChild>
            <a href={links.signUp}>Essayer Reffo</a>
          </Button>
        </div>

        {/* No-JS mobile menu. */}
        <details className="group ml-auto sm:ml-0 lg:hidden">
          <summary
            aria-label="Ouvrir le menu"
            className="hover:bg-surface-muted rounded-control flex size-10 list-none items-center justify-center [&::-webkit-details-marker]:hidden"
          >
            <Menu className="size-5 group-open:hidden" aria-hidden="true" />
            <X className="hidden size-5 group-open:block" aria-hidden="true" />
          </summary>
          <div className="border-border bg-surface shadow-overlay absolute inset-x-0 top-16 border-b">
            <Container className="flex flex-col gap-1 py-4">
              <nav aria-label="Navigation mobile">
                <ul className="flex flex-col">
                  {NAV.map((item) => (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        className="text-fg hover:bg-surface-muted rounded-control block px-3 py-3 font-medium"
                      >
                        {item.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </nav>
              <div className="mt-3 grid grid-cols-2 gap-2">
                <Button asChild variant="secondary">
                  <a href={links.signIn}>Se connecter</a>
                </Button>
                <Button asChild>
                  <a href={links.signUp}>Essayer Reffo</a>
                </Button>
              </div>
            </Container>
          </div>
        </details>
      </Container>
    </header>
  );
}
