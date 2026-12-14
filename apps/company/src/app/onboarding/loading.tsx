import { FormSkeleton, Logo, PageSkeleton, Skeleton } from "@reffo/ui";

export default function Loading() {
  return (
    <main className="mx-auto min-h-dvh w-full max-w-xl px-4 py-10">
      <PageSkeleton className="gap-8">
        <div className="flex items-center justify-between">
          <Logo />
          <Skeleton className="h-4 w-32" />
        </div>
        <FormSkeleton fields={3} />
      </PageSkeleton>
    </main>
  );
}
