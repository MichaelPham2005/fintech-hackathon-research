import { Skeleton } from '@/components/ui/skeleton';
import { vi } from '@/i18n/vi';
export default function Loading() {
  return (
    <div className="space-y-6">
      <p role="status" aria-live="polite">
        {vi.common.loading}
      </p>
      <Skeleton className="h-8 w-2/3 max-w-md" />
      <Skeleton className="h-32 w-full" />
    </div>
  );
}
