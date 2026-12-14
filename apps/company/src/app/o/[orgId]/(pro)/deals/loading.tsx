import { ListSkeleton, PageHeaderSkeleton, PageSkeleton } from "@reffo/ui";

export default function Loading() {
  return (
    <PageSkeleton>
      <PageHeaderSkeleton />
      <ListSkeleton rows={8} columns={5} />
    </PageSkeleton>
  );
}
