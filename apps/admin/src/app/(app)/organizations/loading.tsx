import {
  FilterTabsSkeleton,
  ListSkeleton,
  PageHeaderSkeleton,
  PageSkeleton,
  Skeleton,
} from "@reffo/ui";

export default function Loading() {
  return (
    <PageSkeleton>
      <PageHeaderSkeleton action />
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Skeleton className="h-10 w-full sm:w-80" />
        <FilterTabsSkeleton count={4} />
      </div>
      <ListSkeleton rows={10} columns={5} />
    </PageSkeleton>
  );
}
