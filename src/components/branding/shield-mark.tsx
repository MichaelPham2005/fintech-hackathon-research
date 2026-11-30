import { cn } from '@/lib/cn';
export function ShieldMark({ className }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'shield-mark inline-flex size-11 shrink-0 items-center justify-center text-primary-foreground',
        className,
      )}
    >
      <svg
        className="size-full"
        viewBox="0 0 40 40"
        fill="none"
        aria-hidden="true"
        focusable="false"
      >
        <path
          d="M20 3 34 8v11c0 8-5 14-14 18C11 33 6 27 6 19V8L20 3Z"
          className="fill-brand-navy"
        />
        <path
          d="m20 3 14 5v11c0 8-5 14-14 18v-5c6-3.5 10-7.5 10-13v-8L20 8V3Z"
          className="fill-brand-teal"
        />
        <path
          d="m14 12.5-1.5 1.5a2 2 0 0 0-.3 2.4 21 21 0 0 0 10.4 10.4 2 2 0 0 0 2.4-.3l1.5-1.5-4-3-1.6 1.6a14 14 0 0 1-5.5-5.5L17 16.5l-3-4Z"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M22 11a7 7 0 0 1 7 7m-7-3.5a3.5 3.5 0 0 1 3.5 3.5"
          className="stroke-accent"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
      </svg>
    </span>
  );
}
