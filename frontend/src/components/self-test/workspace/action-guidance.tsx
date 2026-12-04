import type { SelfTestRun } from '@/domain/self-test/run';
import { selectActionGuidance } from '@/domain/self-test/action-guidance';
import { vi } from '@/i18n/vi';

export function ActionGuidance({
  run,
  compact = false,
}: {
  run: SelfTestRun;
  compact?: boolean;
}) {
  const guidance = selectActionGuidance(run);
  if (!guidance) return null;
  return (
    <section
      className={
        compact
          ? 'ws-action-guidance ws-action-guidance-compact'
          : 'ws-card ws-action-guidance'
      }
      aria-label={vi.actionGuidance.title}
    >
      <h3>{vi.actionGuidance.title}</h3>
      {guidance.actions.slice(0, compact ? 1 : 2).map((action) => (
        <div key={action.code}>
          <p>{vi.actionGuidance.actions[action.code]}</p>
          {!compact && <blockquote>{action.quote}</blockquote>}
        </div>
      ))}
      <p className="text-caption text-muted-foreground">
        {compact ? vi.actionGuidance.shortBoundary : vi.actionGuidance.boundary}
      </p>
    </section>
  );
}

export function CrossChannelRoadmap() {
  return (
    <details className="ws-card ws-cross-channel-roadmap">
      <summary>{vi.actionGuidance.roadmap.title}</summary>
      <p className="mt-3 text-caption">{vi.actionGuidance.roadmap.badge}</p>
      <ol className="mt-3 space-y-3">
        {vi.actionGuidance.roadmap.steps.map((step) => (
          <li key={step.title}>
            <strong>{step.title}</strong>
            <p>{step.body}</p>
          </li>
        ))}
      </ol>
      <p className="mt-3 text-caption text-muted-foreground">
        {vi.actionGuidance.roadmap.disclaimer}
      </p>
    </details>
  );
}
