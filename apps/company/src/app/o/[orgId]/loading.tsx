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
      <PageHeaderSkeleton action />
      <StatGridSkeleton />
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <ListSkeleton title rows={5} />
        <ChartSkeleton />
      </div>
    </PageSkeleton>
  );
}
