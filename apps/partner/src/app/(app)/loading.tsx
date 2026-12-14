import { ListSkeleton, PageHeaderSkeleton, PageSkeleton, StatGridSkeleton } from "@reffo/ui";

export default function Loading() {
  return (
    <PageSkeleton>
      <PageHeaderSkeleton action />
      <StatGridSkeleton count={3} className="grid-cols-3 gap-2 sm:gap-4 lg:grid-cols-3" />
      <ListSkeleton title rows={5} columns={4} />
    </PageSkeleton>
  );
}
