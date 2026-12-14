import { ListSkeleton, PageHeaderSkeleton, PageSkeleton, Skeleton } from "@reffo/ui";

export default function Loading() {
  return (
    <PageSkeleton>
      <PageHeaderSkeleton />
      <Skeleton className="h-10 w-full sm:w-80" />
      <ListSkeleton rows={10} columns={4} />
    </PageSkeleton>
  );
}
