import {
  ChartSkeleton,
  FilterTabsSkeleton,
  ListSkeleton,
  PageHeaderSkeleton,
  PageSkeleton,
  StatGridSkeleton,
} from "@reffo/ui";

export default function Loading() {
  return (
    <PageSkeleton>
      <PageHeaderSkeleton />
      <FilterTabsSkeleton count={5} />
      <StatGridSkeleton count={8} />
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <ChartSkeleton />
        <ChartSkeleton />
      </div>
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <ListSkeleton title rows={5} />
        <ChartSkeleton />
      </div>
    </PageSkeleton>
  );
}
