import { DetailsCardSkeleton, ListSkeleton, PageHeaderSkeleton, PageSkeleton } from "@reffo/ui";

export default function Loading() {
  return (
    <PageSkeleton>
      <PageHeaderSkeleton back />
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <DetailsCardSkeleton items={4} />
        <DetailsCardSkeleton items={4} />
      </div>
      <ListSkeleton title rows={4} columns={4} />
    </PageSkeleton>
  );
}
