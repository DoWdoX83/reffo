import { CardSkeleton, PageHeaderSkeleton, PageSkeleton } from "@reffo/ui";

export default function Loading() {
  return (
    <PageSkeleton>
      <PageHeaderSkeleton back action />
      <CardSkeleton lines={12} />
    </PageSkeleton>
  );
}
