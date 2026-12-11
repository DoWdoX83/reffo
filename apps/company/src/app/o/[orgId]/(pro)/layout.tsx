import { requireFullAccess } from "@/lib/api";

export default async function ProLayout({ children, params }: LayoutProps<"/o/[orgId]">) {
  const { orgId } = await params;
  await requireFullAccess(orgId);
  return children;
}
