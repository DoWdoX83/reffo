import { FormSkeleton, ListSkeleton, PageHeaderSkeleton, PageSkeleton } from "@reffo/ui";

export default function Loading() {
  return (
    <PageSkeleton>
      <PageHeaderSkeleton />
      <FormSkeleton fields={5} />
      <ListSkeleton title rows={3} columns={3} />
    </PageSkeleton>
  );
}
