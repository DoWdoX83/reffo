import {
  ChartSkeleton,
  ListSkeleton,
  PageHeaderSkeleton,
  PageSkeleton,
  StatGridSkeleton,
} from "@reffo/ui";

export default function Loading() {
  return (
    <PageSkeleton>
      <PageHeaderSkeleton />
      <StatGridSkeleton count={8} />
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <ChartSkeleton />
        <ListSkeleton title rows={5} columns={2} />
      </div>
    </PageSkeleton>
  );
}
