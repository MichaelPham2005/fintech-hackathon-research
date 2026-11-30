import type { ReactNode } from 'react';
import { Shield } from 'lucide-react';
import { ShieldMark } from '@/components/branding/shield-mark';
import { vi } from '@/i18n/vi';
export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <section className="empty-state grid overflow-hidden rounded-lg border bg-card lg:min-h-[25rem] lg:grid-cols-[1.4fr_1fr]">
      <div className="flex flex-col items-start justify-center p-7 md:p-12 lg:p-14">
        <div className="mb-7 flex items-center gap-3">
          <ShieldMark className="size-9" />
          <span className="text-small font-semibold tracking-tight text-brand-navy">
            {vi.app.name}
          </span>
        </div>
        <h1 className="max-w-xl text-h1 font-semibold leading-tight text-balance md:text-display">
          {title}
        </h1>
        <p className="mt-5 max-w-lg text-body leading-relaxed text-muted-foreground">
          {description}
        </p>
        {action && <div className="mt-7">{action}</div>}
      </div>
      <div
        aria-hidden="true"
        className="shield-illustration relative hidden items-center justify-center overflow-hidden border-l lg:flex"
      >
        <div className="relative z-10 flex size-36 rotate-[-8deg] items-center justify-center rounded-[2.5rem] border border-card/70 bg-card/80 shadow-elevated">
          <Shield className="size-20 text-primary" strokeWidth={1.1} />
        </div>
        <span className="absolute top-16 right-16 size-3 rounded-full border border-primary/30 bg-card" />
        <span className="absolute bottom-20 left-14 size-2 rounded-full bg-primary/30" />
      </div>
    </section>
  );
}
