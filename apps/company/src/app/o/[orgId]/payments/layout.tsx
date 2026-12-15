import { requireSettleAccess } from "@/lib/api";

export default async function PaymentsLayout({
  children,
  params,
}: LayoutProps<"/o/[orgId]/payments">) {
  const { orgId } = await params;
  await requireSettleAccess(orgId);
  return children;
}
