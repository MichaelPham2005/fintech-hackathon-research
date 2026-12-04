import { vi } from '@/i18n/vi';
import type { Metadata } from 'next';
import Link from 'next/link';
import { EngineTestLauncher } from '@/components/engine-test/engine-test-launcher';
import { EngineTestWorkspace } from '@/components/engine-test/engine-test-workspace';
import { getBackendRun } from '@/infrastructure/self-test/backend-service';

const copy = vi.engineTest;

export const metadata: Metadata = { title: copy.title };

export default async function EngineTestPage({
  searchParams,
}: {
  searchParams: Promise<{ run?: string | string[] }>;
}) {
  const { run: id } = await searchParams;
  const run = typeof id === 'string' ? await getBackendRun(id) : null;
  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <header className="space-y-2">
        <Link href="/self-test" className="text-sm underline">
          {copy.back}
        </Link>
        <h1 className="text-2xl font-semibold">{copy.title}</h1>
        <p className="text-muted-foreground">{copy.intro}</p>
      </header>
      {id && !run && <p role="alert">{copy.missing}</p>}
      {run ? (
        <EngineTestWorkspace key={run.id} initialRun={run} />
      ) : (
        <EngineTestLauncher />
      )}
    </div>
  );
}
