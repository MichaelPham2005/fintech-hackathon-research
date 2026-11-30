import { Monitor, ShieldCheck, Smartphone, Users } from 'lucide-react';
import { ExecutionModeBadge } from '@/components/feedback/execution-mode-badge';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { vi } from '@/i18n/vi';

export function LiveIntroduction({ creating = false }: { creating?: boolean }) {
  const copy = vi.liveCreate;
  return (
    <header className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <Badge>
          <Users aria-hidden="true" />
          {copy.twoPeople}
        </Badge>
        <ExecutionModeBadge mode="ui_simulation" />
      </div>
      <div className="max-w-3xl space-y-2">
        <h1 className="text-h1 font-bold md:text-display">
          {creating ? copy.createTitle : copy.title}
        </h1>
        <p className="text-body-lg leading-relaxed text-muted-foreground">
          {copy.description}
        </p>
      </div>
      <ol aria-label={copy.stepsLabel} className="grid gap-3 md:grid-cols-2">
        {copy.steps.map((step, index) => {
          const Icon = index === 0 ? Monitor : Smartphone;
          return (
            <li
              key={step}
              className="flex items-center gap-3 rounded-md border bg-card p-4"
            >
              <span
                className="flex size-8 shrink-0 items-center justify-center rounded-full bg-accent font-semibold text-primary"
                aria-hidden="true"
              >
                {index + 1}
              </span>
              <Icon
                className="size-5 shrink-0 text-primary"
                aria-hidden="true"
              />
              <span className="text-small font-medium">{step}</span>
            </li>
          );
        })}
      </ol>
      <Alert className="flex gap-3 [&>svg]:mb-0 [&>svg]:shrink-0">
        <ShieldCheck aria-hidden="true" />
        <AlertDescription className="space-y-2">
          <p className="font-semibold text-foreground">
            {copy.capacity} {copy.otherBrowser}
          </p>
          <p>{copy.consent}</p>
        </AlertDescription>
      </Alert>
    </header>
  );
}
