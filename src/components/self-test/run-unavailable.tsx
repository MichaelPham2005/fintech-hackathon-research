import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Breadcrumbs } from '@/components/layout/breadcrumbs';
import { vi } from '@/i18n/vi';

export function RunUnavailable({
  scenarioId,
  scenarioTitle,
}: {
  scenarioId: string;
  scenarioTitle: string;
}) {
  return (
    <div className="space-y-5">
      <Breadcrumbs
        items={[
          { label: vi.navigation.home, href: '/' },
          { label: vi.navigation.selfTest, href: '/self-test' },
          { label: scenarioTitle, href: `/self-test/${scenarioId}` },
          { label: vi.disclosure.runUnavailable },
        ]}
      />
      <section className="space-y-5 rounded-lg border bg-card p-7 md:p-12">
        <h1 className="text-h1 font-semibold">
          {vi.disclosure.runUnavailable}
        </h1>
        <p className="max-w-2xl leading-relaxed text-muted-foreground">
          {vi.disclosure.runUnavailableDescription}
        </p>
        <Button asChild variant="outline">
          <Link href={`/self-test/${scenarioId}`}>
            {vi.disclosure.backToDisclosure}
          </Link>
        </Button>
      </section>
    </div>
  );
}
