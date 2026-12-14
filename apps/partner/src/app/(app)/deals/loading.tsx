import { ListSkeleton, PageHeaderSkeleton, PageSkeleton } from "@reffo/ui";

export default function Loading() {
  return (
    <PageSkeleton>
      <PageHeaderSkeleton action />
      <ListSkeleton rows={8} columns={4} />
    </PageSkeleton>
  );
}
