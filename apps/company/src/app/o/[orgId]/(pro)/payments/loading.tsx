import { CardSkeleton, ListSkeleton, PageHeaderSkeleton, PageSkeleton } from "@reffo/ui";

export default function Loading() {
  return (
    <PageSkeleton>
      <PageHeaderSkeleton />
      <CardSkeleton lines={2} />
      <ListSkeleton title rows={5} columns={4} />
    </PageSkeleton>
  );
}
