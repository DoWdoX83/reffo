import {
  DetailsCardSkeleton,
  ListSkeleton,
  PageHeaderSkeleton,
  PageSkeleton,
  StatGridSkeleton,
} from "@reffo/ui";

export default function Loading() {
  return (
    <PageSkeleton>
      <PageHeaderSkeleton back action />
      <StatGridSkeleton />
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <DetailsCardSkeleton items={6} />
        <DetailsCardSkeleton items={6} />
      </div>
      <ListSkeleton title rows={4} columns={4} />
    </PageSkeleton>
  );
}
