"use client";

import { Button } from "@reffo/ui";
import { Menu, X } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Container } from "./layout";

export function MobileMenu({
  nav,
  signIn,
  signUp,
}: {
  nav: { href: string; label: string }[];
  signIn: string;
  signUp: string;
}) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const router = useRouter();
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => setOpen(false), [pathname]);

  useEffect(() => {
    if (!open) return;
    // Links in a closed menu are never in the viewport, so Next never prefetches them.
    for (const item of nav) router.prefetch(item.href);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    const onPointer = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer);
    };
  }, [open, nav, router]);

  return (
    <div ref={root} className="ml-auto sm:ml-0 lg:hidden">
      <button
        type="button"
        aria-label={open ? "Fermer le menu" : "Ouvrir le menu"}
        aria-expanded={open}
        aria-controls="mobile-menu"
        onClick={() => setOpen((v) => !v)}
        className="hover:bg-surface-muted rounded-control flex size-10 items-center justify-center"
      >
        {open ? (
          <X className="size-5" aria-hidden="true" />
        ) : (
          <Menu className="size-5" aria-hidden="true" />
        )}
      </button>
      {open && (
        <div
          id="mobile-menu"
          className="border-border bg-surface shadow-overlay absolute inset-x-0 top-16 border-b"
        >
          <Container className="flex flex-col gap-1 py-4">
            <nav aria-label="Navigation mobile">
              <ul className="flex flex-col">
                {nav.map((item) => (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      onClick={() => setOpen(false)}
                      aria-current={pathname.startsWith(item.href) ? "page" : undefined}
                      className="text-fg hover:bg-surface-muted aria-[current=page]:text-brand rounded-control block px-3 py-3 font-medium"
                    >
                      {item.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <Button asChild variant="secondary">
                <a href={signIn}>Se connecter</a>
              </Button>
              <Button asChild>
                <a href={signUp}>Essayer Reffo</a>
              </Button>
            </div>
          </Container>
        </div>
      )}
    </div>
  );
}
