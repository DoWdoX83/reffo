import { FormSkeleton, PageHeaderSkeleton, PageSkeleton } from "@reffo/ui";

export default function Loading() {
  return (
    <PageSkeleton>
      <PageHeaderSkeleton />
      <FormSkeleton fields={6} />
    </PageSkeleton>
  );
}
