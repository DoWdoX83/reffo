import { ListSkeleton, PageHeaderSkeleton, PageSkeleton } from "@reffo/ui";

export default function Loading() {
  return (
    <PageSkeleton>
      <PageHeaderSkeleton description={false} action />
      <ListSkeleton rows={8} columns={2} />
    </PageSkeleton>
  );
}
