import { CardSkeleton, PageSkeleton, Skeleton } from "@reffo/ui";
import { Container, Section } from "@/components/layout";

export default function Loading() {
  return (
    <Section>
      <Container>
        <PageSkeleton className="gap-12">
          <div className="mx-auto flex w-full max-w-3xl flex-col items-center gap-4">
            <Skeleton className="rounded-pill h-7 w-40" />
            <Skeleton className="h-10 w-full sm:h-12" />
            <Skeleton className="h-10 w-3/4 sm:h-12" />
            <Skeleton className="mt-2 h-5 w-full max-w-xl" />
            <Skeleton className="h-5 w-2/3 max-w-md" />
            <div className="mt-4 flex flex-wrap justify-center gap-3">
              <Skeleton className="h-11 w-44" />
              <Skeleton className="h-11 w-36" />
            </div>
          </div>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <CardSkeleton lines={3} />
            <CardSkeleton lines={3} />
            <CardSkeleton lines={3} />
          </div>
        </PageSkeleton>
      </Container>
    </Section>
  );
}
