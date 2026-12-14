import { CardSkeleton, ListSkeleton, PageHeaderSkeleton, PageSkeleton } from "@reffo/ui";

export default function Loading() {
  return (
    <PageSkeleton>
      <PageHeaderSkeleton />
      <CardSkeleton lines={3} />
      <ListSkeleton title rows={3} columns={4} />
      <CardSkeleton lines={1} />
    </PageSkeleton>
  );
}
