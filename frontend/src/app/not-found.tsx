import Link from 'next/link';
import { EmptyState } from '@/components/feedback/empty-state';
import { Button } from '@/components/ui/button';
import { vi } from '@/i18n/vi';
export default function NotFound() {
  return (
    <EmptyState
      {...vi.pages.notFound}
      action={
        <Button asChild>
          <Link href="/">{vi.common.backHome}</Link>
        </Button>
      }
    />
  );
}
