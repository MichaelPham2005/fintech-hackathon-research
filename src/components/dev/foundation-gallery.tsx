'use client';
import { Info } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from '@/components/ui/card';
import { Alert, AlertTitle, AlertDescription } from '@/components/ui/alert';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import {
  Accordion,
  AccordionItem,
  AccordionTrigger,
  AccordionContent,
} from '@/components/ui/accordion';
import {
  Sheet,
  SheetTrigger,
  SheetContent,
  SheetTitle,
  SheetDescription,
} from '@/components/ui/sheet';
import {
  TooltipProvider,
  Tooltip,
  TooltipTrigger,
  TooltipContent,
} from '@/components/ui/tooltip';
import { Skeleton } from '@/components/ui/skeleton';
import { ExecutionModeBadge } from '@/components/feedback/execution-mode-badge';
import { ServiceHealthBadge } from '@/components/feedback/service-health-badge';
import { vi } from '@/i18n/vi';

export function FoundationGallery() {
  return (
    <div className="space-y-8">
      <div className="space-y-4">
        <ExecutionModeBadge mode="ui_simulation" />
        <h1 className="text-h1 font-bold">{vi.gallery.title}</h1>
        <p className="text-muted-foreground">{vi.gallery.description}</p>
      </div>
      <Card>
        <CardHeader>
          <CardTitle>{vi.gallery.controlsTitle}</CardTitle>
          <CardDescription>{vi.gallery.controlsDescription}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-4">
          <Button>{vi.gallery.primaryButton}</Button>
          <Button variant="outline">{vi.gallery.secondaryButton}</Button>
          <Button disabled>{vi.gallery.disabledButton}</Button>
          <Badge>{vi.gallery.badge}</Badge>
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  size="icon"
                  variant="outline"
                  aria-label={vi.gallery.information}
                >
                  <Info aria-hidden="true" />
                </Button>
              </TooltipTrigger>
              <TooltipContent>{vi.gallery.tooltip}</TooltipContent>
            </Tooltip>
          </TooltipProvider>
        </CardContent>
      </Card>
      <Alert>
        <Info aria-hidden="true" />
        <AlertTitle>{vi.gallery.alertTitle}</AlertTitle>
        <AlertDescription>{vi.gallery.alertDescription}</AlertDescription>
      </Alert>
      <section
        aria-label={vi.gallery.serviceStates}
        className="flex flex-wrap gap-4"
      >
        <ServiceHealthBadge />
        <ServiceHealthBadge health="ready" />
        <ServiceHealthBadge health="degraded" />
        <ServiceHealthBadge health="unavailable" />
      </section>
      <Card>
        <CardHeader>
          <CardTitle>{vi.gallery.expandableTitle}</CardTitle>
        </CardHeader>
        <CardContent>
          <Tabs defaultValue="summary">
            <TabsList aria-label={vi.gallery.tabsLabel}>
              <TabsTrigger value="summary">{vi.gallery.summary}</TabsTrigger>
              <TabsTrigger value="details">{vi.gallery.details}</TabsTrigger>
            </TabsList>
            <TabsContent value="summary">
              {vi.gallery.summaryContent}
            </TabsContent>
            <TabsContent value="details">
              {vi.gallery.detailsContent}
            </TabsContent>
          </Tabs>
          <Accordion type="single" collapsible className="mt-6">
            <AccordionItem value="help">
              <AccordionTrigger>{vi.gallery.help}</AccordionTrigger>
              <AccordionContent>{vi.gallery.helpContent}</AccordionContent>
            </AccordionItem>
          </Accordion>
        </CardContent>
      </Card>
      <Sheet>
        <SheetTrigger asChild>
          <Button variant="outline">{vi.gallery.openSheet}</Button>
        </SheetTrigger>
        <SheetContent>
          <SheetTitle>{vi.gallery.sheetTitle}</SheetTitle>
          <SheetDescription>{vi.gallery.sheetDescription}</SheetDescription>
          <Button>{vi.gallery.sheetButton}</Button>
        </SheetContent>
      </Sheet>
      <section className="space-y-3" aria-label={vi.gallery.loadingLabel}>
        <p>{vi.gallery.loadingContent}</p>
        <Skeleton className="h-6 w-1/2" />
        <Skeleton className="h-20 w-full" />
      </section>
    </div>
  );
}
