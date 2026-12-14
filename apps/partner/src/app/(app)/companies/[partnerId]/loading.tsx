import { CardSkeleton, DetailsCardSkeleton, PageHeaderSkeleton, PageSkeleton } from "@reffo/ui";

export default function Loading() {
  return (
    <PageSkeleton>
      <PageHeaderSkeleton back />
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <DetailsCardSkeleton items={4} />
        <CardSkeleton lines={4} />
      </div>
    </PageSkeleton>
  );
}
