import type { ReactNode } from "react";
import { ProspectingTabs } from "./prospecting-tabs";

export default function ProspectingLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-col gap-6">
      <ProspectingTabs />
      {children}
    </div>
  );
}
