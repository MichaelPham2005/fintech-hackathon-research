'use client';
import * as React from 'react';
import * as Primitive from '@radix-ui/react-accordion';
import { ChevronDown } from 'lucide-react';
import { cn } from '@/lib/cn';
const Accordion = Primitive.Root;
function AccordionItem({
  className,
  ...props
}: React.ComponentProps<typeof Primitive.Item>) {
  return <Primitive.Item className={cn('border-b', className)} {...props} />;
}
function AccordionTrigger({
  className,
  children,
  ...props
}: React.ComponentProps<typeof Primitive.Trigger>) {
  return (
    <Primitive.Header className="flex">
      <Primitive.Trigger
        className={cn(
          'flex min-h-11 w-full items-center justify-between gap-4 rounded-sm py-4 text-left text-small font-semibold transition-colors hover:text-primary [&[data-state=open]>svg]:rotate-180',
          className,
        )}
        {...props}
      >
        {children}
        <ChevronDown
          aria-hidden="true"
          className="size-4 shrink-0 text-muted-foreground transition-transform duration-150"
        />
      </Primitive.Trigger>
    </Primitive.Header>
  );
}
function AccordionContent({
  className,
  children,
  ...props
}: React.ComponentProps<typeof Primitive.Content>) {
  return (
    <Primitive.Content {...props}>
      <div className={cn('pb-4 text-small text-muted-foreground', className)}>
        {children}
      </div>
    </Primitive.Content>
  );
}
export { Accordion, AccordionItem, AccordionTrigger, AccordionContent };
