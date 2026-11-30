import { Compass } from 'lucide-react';
import { vi } from '@/i18n/vi';

export function ShieldGuide() {
  return (
    <aside
      className="rounded-lg border bg-card/70 p-4 md:p-5"
      aria-labelledby="shield-guide-title"
    >
      <div className="flex items-center justify-between gap-3">
        <h2 id="shield-guide-title" className="text-small font-semibold">
          {vi.lab.guideTitle}
        </h2>
        <span className="text-small font-semibold">{vi.lab.guideLabel}</span>
      </div>
      <div className="mt-3 flex items-center gap-4">
        <p className="text-small leading-relaxed text-muted-foreground">
          {vi.lab.guide}
        </p>
        <div
          className="relative hidden size-24 shrink-0 sm:block"
          aria-hidden="true"
        >
          <svg viewBox="0 0 100 110" className="size-full" fill="none">
            <path
              d="M50 8 85 22l-3 32c-2 24-17 38-32 47-15-9-30-23-32-47l-3-32L50 8Z"
              className="fill-card stroke-primary"
              strokeWidth="6"
              strokeLinejoin="round"
            />
            <ellipse
              cx="37"
              cy="49"
              rx="4"
              ry="6"
              className="fill-brand-navy"
            />
            <ellipse
              cx="63"
              cy="49"
              rx="4"
              ry="6"
              className="fill-brand-navy"
            />
            <path
              d="M40 65q10 12 20 0"
              className="stroke-brand-navy"
              strokeWidth="3"
              strokeLinecap="round"
            />
          </svg>
          <Compass className="absolute -right-1 bottom-0 size-8 rounded-full bg-accent p-1 text-primary" />
        </div>
      </div>
    </aside>
  );
}
