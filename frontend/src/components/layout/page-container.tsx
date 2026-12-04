import type { ComponentProps } from 'react';
import { cn } from '@/lib/cn';
export function PageContainer({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      className={cn(
        'mx-auto w-full max-w-[84rem] px-5 md:px-8 xl:px-12',
        className,
      )}
      {...props}
    />
  );
}
