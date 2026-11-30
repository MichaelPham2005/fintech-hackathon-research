import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { vi } from '@/i18n/vi';

export function LiveJoinLoading() {
  return (
    <Card
      className="mx-auto max-w-3xl"
      role="status"
      aria-live="polite"
      aria-busy="true"
    >
      <CardHeader>
        <CardTitle>{vi.liveJoin.loadingTitle}</CardTitle>
        <CardDescription>{vi.liveJoin.loadingDescription}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <Skeleton className="h-10 w-36" />
        <Skeleton className="h-16 w-full" />
        <Skeleton className="h-11 w-full" />
      </CardContent>
    </Card>
  );
}
