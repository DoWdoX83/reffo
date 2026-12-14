import { CardSkeleton, ListSkeleton, PageHeaderSkeleton, PageSkeleton } from "@reffo/ui";

export default function Loading() {
  return (
    <PageSkeleton>
      <PageHeaderSkeleton back action />
      <CardSkeleton lines={2} />
      <ListSkeleton rows={5} columns={4} />
    </PageSkeleton>
  );
}
