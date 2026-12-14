import { CardSkeleton, FormSkeleton, PageHeaderSkeleton, PageSkeleton } from "@reffo/ui";

export default function Loading() {
  return (
    <PageSkeleton>
      <PageHeaderSkeleton />
      <FormSkeleton fields={3} />
      <CardSkeleton lines={4} />
    </PageSkeleton>
  );
}
