import { CardSkeleton, ListSkeleton, PageHeaderSkeleton, PageSkeleton } from "@reffo/ui";

export default function Loading() {
  return (
    <PageSkeleton>
      <PageHeaderSkeleton />
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <CardSkeleton lines={3} />
        <CardSkeleton lines={3} />
      </div>
      <ListSkeleton title rows={4} columns={3} />
    </PageSkeleton>
  );
}
