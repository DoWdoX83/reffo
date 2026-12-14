import { Button, Logo } from "@reffo/ui";
import Link from "next/link";
import { links } from "@/lib/site";
import { Container } from "./layout";
import { MobileMenu } from "./mobile-menu";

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

        <MobileMenu nav={NAV} signIn={links.signIn} signUp={links.signUp} />
      </Container>
    </header>
  );
}
