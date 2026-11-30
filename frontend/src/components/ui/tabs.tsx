'use client';
import * as React from 'react';
import * as Primitive from '@radix-ui/react-tabs';
import { cn } from '@/lib/cn';
const Tabs = Primitive.Root;
function TabsList({
  className,
  ...props
}: React.ComponentProps<typeof Primitive.List>) {
  return (
    <Primitive.List
      className={cn(
        'inline-flex flex-wrap gap-1 rounded-md border bg-muted p-1',
        className,
      )}
      {...props}
    />
  );
}
function TabsTrigger({
  className,
  ...props
}: React.ComponentProps<typeof Primitive.Trigger>) {
  return (
    <Primitive.Trigger
      className={cn(
        'min-h-11 min-w-11 rounded-sm border border-transparent px-4 py-2 text-small font-medium text-muted-foreground transition-[color,background-color,box-shadow] data-[state=active]:border-border data-[state=active]:bg-card data-[state=active]:text-primary data-[state=active]:shadow-sm disabled:opacity-50',
        className,
      )}
      {...props}
    />
  );
}
function TabsContent({
  className,
  ...props
}: React.ComponentProps<typeof Primitive.Content>) {
  return (
    <Primitive.Content
      className={cn('mt-4 rounded-sm', className)}
      {...props}
    />
  );
}
export { Tabs, TabsList, TabsTrigger, TabsContent };
