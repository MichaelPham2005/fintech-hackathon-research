import { Skeleton } from '@/components/ui/skeleton';
import { vi } from '@/i18n/vi';
import { LabHeader } from './lab-header';

export function LabLoading() {
  return (
    <div className="space-y-7">
      <LabHeader />
      <p role="status" aria-live="polite" className="text-muted-foreground">
        {vi.lab.loading}
      </p>
      <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: 8 }, (_, index) => (
          <div key={index} className="space-y-5 rounded-lg border bg-card p-6">
            <Skeleton className="size-14 rounded-full" />
            <Skeleton className="h-6 w-3/4" />
            <Skeleton className="h-20 w-full" />
            <Skeleton className="h-32 w-full" />
            <Skeleton className="h-11 w-full" />
          </div>
        ))}
      </div>
    </div>
  );
}
