'use client';
import Link from 'next/link';
import { TriangleAlert } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { vi } from '@/i18n/vi';
export function AppErrorState({ onRetry }: { onRetry?: () => void }) {
  return (
    <section
      className="space-y-5 rounded-lg border bg-card p-7 shadow-elevated md:p-12"
      aria-labelledby="app-error-title"
    >
      <TriangleAlert
        aria-hidden="true"
        className="size-11 rounded-xl bg-status-degraded/10 p-2.5 text-status-degraded"
      />
      <h1 id="app-error-title" className="text-h2 font-bold">
        {vi.pages.error.title}
      </h1>
      <p className="max-w-2xl leading-relaxed text-muted-foreground">
        {vi.pages.error.description}
      </p>
      <div className="flex flex-wrap gap-3">
        {onRetry && <Button onClick={onRetry}>{vi.common.retry}</Button>}
        <Button variant="outline" asChild>
          <Link href="/">{vi.common.backHome}</Link>
        </Button>
      </div>
    </section>
  );
}
