import { FilterTabsSkeleton, ListSkeleton, PageHeaderSkeleton, PageSkeleton } from "@reffo/ui";

export default function Loading() {
  return (
    <PageSkeleton>
      <PageHeaderSkeleton />
      <FilterTabsSkeleton count={4} />
      <ListSkeleton rows={10} columns={5} />
    </PageSkeleton>
  );
}
