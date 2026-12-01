import { UserRound } from 'lucide-react';
import type { FixturePreviewDefinition } from '@/domain/self-test/run';
import type { ScenarioDefinition } from '@/domain/self-test/scenario';
import { formatDuration } from '@/lib/format-duration';
import { vi } from '@/i18n/vi';
import { CallWaveform, PhoneFrame } from './workspace/protected-phone-surface';

export function FixturePreview({
  preview,
  scenario,
}: {
  preview: FixturePreviewDefinition;
  scenario: ScenarioDefinition;
}) {
  return (
    <section
      className="disclosure-preview"
      aria-label={vi.disclosure.fixtureTitle}
    >
      <PhoneFrame title={vi.disclosure.fixtureTitle}>
        <div className="ws-caller-avatar">
          <UserRound size={46} strokeWidth={1.5} aria-hidden="true" />
        </div>
        <h2 className="ws-phone-title">{scenario.titleVi}</h2>
        <p className="ws-caller-notice">{vi.disclosure.caller}</p>
        {!scenario.executionModes.includes('replay_real_pipeline') && (
          <p className="ws-phone-time">
            {formatDuration(preview.durationMs ?? 0)}
          </p>
        )}
        <CallWaveform />
        <div className="disclosure-excerpt">
          <q>{preview.excerpts[0]}</q>
        </div>
        <p className="ws-caller-notice">{vi.disclosure.excerptNotice}</p>
      </PhoneFrame>
    </section>
  );
}
