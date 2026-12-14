import { CardSkeleton, DetailsCardSkeleton, PageHeaderSkeleton, PageSkeleton } from "@reffo/ui";

export default function Loading() {
  return (
    <PageSkeleton>
      <PageHeaderSkeleton back action />
      <CardSkeleton lines={1} description={false} />
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] lg:items-start">
        <div className="flex flex-col gap-4">
          <DetailsCardSkeleton items={6} />
          <DetailsCardSkeleton items={2} />
        </div>
        <div className="flex flex-col gap-4">
          <CardSkeleton lines={4} />
          <CardSkeleton lines={5} description={false} />
        </div>
      </div>
    </PageSkeleton>
  );
}
