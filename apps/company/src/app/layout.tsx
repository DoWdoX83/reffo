import { Toaster } from "@reffo/ui";
import { GeistMono } from "geist/font/mono";
import { GeistSans } from "geist/font/sans";
import type { Metadata, Viewport } from "next";
import { NextIntlClientProvider } from "next-intl";
import { Suspense, type ReactNode } from "react";
import { RouteLoadingOverlay } from "@/components/route-loading-overlay";
import { Providers } from "./providers";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Reffo", template: "%s · Reffo" },
  description: "Gérez vos apporteurs d'affaires, vos affaires et vos commissions.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { themeColor: "#F8F9FC" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="fr" className={`${GeistSans.variable} ${GeistMono.variable}`}>
      <body>
        <NextIntlClientProvider>
          <Providers>{children}</Providers>
          <Toaster />
          <Suspense fallback={null}>
            <RouteLoadingOverlay />
          </Suspense>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
