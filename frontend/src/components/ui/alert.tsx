import type { ComponentProps } from 'react';
import { cn } from '@/lib/cn';
// Static notices are not assertive announcements. Callers opt into role="alert" only when necessary.
function Alert({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      role="note"
      data-slot="alert"
      className={cn(
        'rounded-md border border-primary/15 bg-accent/30 p-5 text-foreground [&>svg]:mb-3 [&>svg]:size-5 [&>svg]:text-primary',
        className,
      )}
      {...props}
    />
  );
}
function AlertTitle({ className, ...props }: ComponentProps<'h2'>) {
  return <h2 className={cn('mb-2 font-semibold', className)} {...props} />;
}
function AlertDescription({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      className={cn(
        'text-small leading-relaxed text-muted-foreground',
        className,
      )}
      {...props}
    />
  );
}
export { Alert, AlertTitle, AlertDescription };
