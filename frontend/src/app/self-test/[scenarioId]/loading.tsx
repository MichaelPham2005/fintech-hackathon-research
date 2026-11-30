import { Skeleton } from '@/components/ui/skeleton';
import { vi } from '@/i18n/vi';
export default function Loading() {
  return (
    <section aria-busy="true" className="space-y-7">
      <p role="status" aria-live="polite" className="text-muted-foreground">
        {vi.disclosure.loading}
      </p>
      <Skeleton className="h-10 w-2/3 max-w-lg" />
      <div className="grid gap-6 xl:grid-cols-[0.65fr_1fr]">
        <Skeleton className="h-[34rem] w-full rounded-lg" />
        <div className="space-y-5 rounded-lg border bg-card p-7">
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-48 w-full" />
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-12 w-full" />
        </div>
      </div>
    </section>
  );
}
