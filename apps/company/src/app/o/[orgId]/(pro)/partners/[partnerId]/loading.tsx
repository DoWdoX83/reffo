import { CardSkeleton, DetailsCardSkeleton, PageHeaderSkeleton, PageSkeleton } from "@reffo/ui";

export default function Loading() {
  return (
    <PageSkeleton>
      <PageHeaderSkeleton back action />
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <DetailsCardSkeleton items={4} />
        <DetailsCardSkeleton items={4} />
      </div>
      <CardSkeleton lines={3} />
    </PageSkeleton>
  );
}
