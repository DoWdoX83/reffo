import { CardSkeleton, PageHeaderSkeleton, PageSkeleton } from "@reffo/ui";

export default function Loading() {
  return (
    <PageSkeleton>
      <PageHeaderSkeleton back />
      <CardSkeleton lines={10} />
      <CardSkeleton lines={3} />
    </PageSkeleton>
  );
}
