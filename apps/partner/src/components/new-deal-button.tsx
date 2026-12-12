"use client";

import {
  Avatar,
  Button,
  type ButtonProps,
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@reffo/ui";
import { ChevronRight } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { createContext, useContext, useState, type ReactNode } from "react";

export type DealCompany = { partnerId: string; name: string };

const DealCompaniesContext = createContext<DealCompany[]>([]);

export function DealCompaniesProvider({
  companies,
  children,
}: {
  companies: DealCompany[];
  children: ReactNode;
}) {
  return (
    <DealCompaniesContext.Provider value={companies}>{children}</DealCompaniesContext.Provider>
  );
}

export const newDealHref = (partnerId: string) => `/deals/new?company=${partnerId}`;

/** List of companies linking to the deal form of each one. */
export function CompanyPicker({
  companies,
  onPick,
}: {
  companies: DealCompany[];
  onPick?: () => void;
}) {
  return (
    <ul className="flex flex-col gap-2">
      {companies.map((company) => (
        <li key={company.partnerId}>
          <Link
            href={newDealHref(company.partnerId)}
            onClick={onPick}
            className="rounded-control border-border hover:bg-surface-muted flex items-center gap-3 border p-3 text-sm font-medium transition-colors"
          >
            <Avatar name={company.name} size="sm" />
            <span className="min-w-0 flex-1 truncate">{company.name}</span>
            <ChevronRight className="text-fg-muted size-4" aria-hidden="true" />
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** "Submit a deal": goes straight to the form with one company, asks which one otherwise. */
export function NewDealButton({ children, ...props }: Omit<ButtonProps, "asChild" | "onClick">) {
  const t = useTranslations("partnerDeals.pickCompany");
  const companies = useContext(DealCompaniesContext);
  const [open, setOpen] = useState(false);

  if (companies.length <= 1) {
    return (
      <Button asChild {...props}>
        <Link href={companies[0] ? newDealHref(companies[0].partnerId) : "/deals/new"}>
          {children}
        </Link>
      </Button>
    );
  }

  return (
    <>
      <Button {...props} onClick={() => setOpen(true)}>
        {children}
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("title")}</DialogTitle>
            <DialogDescription>{t("description")}</DialogDescription>
          </DialogHeader>
          <DialogBody>
            <CompanyPicker companies={companies} onPick={() => setOpen(false)} />
          </DialogBody>
        </DialogContent>
      </Dialog>
    </>
  );
}
